import type { PinEventType } from "@bluprint/shared";
import type { ContractorKey } from "./socios-contractors";
import { contractorPool } from "./socios-contractors";
import { layouts, roomNames, type LayoutName } from "./socios-layouts";
import {
	commentTexts,
	type PhotoKey,
	photoKeys,
	type PinTemplate,
	pinTemplates,
} from "./socios-pin-catalog";
import type { PlanFileDiscipline } from "./socios-plan-files";
import type { EmployeeKey, PinSlot, SociosProject } from "./socios-projects";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const GOLDEN = 0.618034;

export type Author = EmployeeKey | "admin";

export interface BuiltEvent {
	type: PinEventType;
	author: Author;
	at: Date;
	text?: string;
}

export interface BuiltPin {
	slot: PinSlot;
	disciplineName: string;
	room: string;
	title: string;
	description: string;
	x: number;
	y: number;
	status: "pending" | "completed";
	createdBy: Author;
	completedBy: Author | null;
	createdAt: Date;
	updatedAt: Date;
	completedAt: Date | null;
	contractor: ContractorKey | null;
	photos: PhotoKey[];
	events: BuiltEvent[];
}

const disciplineNameOf: Record<PlanFileDiscipline, string | undefined> = {
	geral: undefined,
	hidraulica: "Hidráulica",
	eletrica: "Elétrica",
	impermeabilizacao: "Impermeabilização",
};

function templatesFor(slot: PinSlot): PinTemplate[] {
	const wanted = disciplineNameOf[slot.discipline];
	const available = new Set(roomNames(slot.layout));
	return pinTemplates.filter(
		(template) =>
			(wanted
				? template.discipline === wanted
				: template.discipline !== "Impermeabilização") &&
			template.rooms.some((room) => available.has(room)),
	);
}

const fraction = (index: number, step: number, offset = 0) =>
	(index * step + offset) % 1;

function pointIn(layout: LayoutName, room: string, index: number) {
	const rect = layouts[layout].rooms[room]!;
	const round = (value: number) => Math.round(value * 1e6) / 1e6;
	return {
		x: round(rect.x + rect.w * (0.2 + 0.6 * fraction(index, GOLDEN))),
		y: round(rect.y + rect.h * (0.35 + 0.5 * fraction(index, 0.381966, 0.3))),
	};
}

function photosFor(template: PinTemplate, index: number): PhotoKey[] {
	if (index % 2 !== 0) return [];
	const count = 1 + (index % 3);
	const first = template.photo ?? photoKeys[index % photoKeys.length]!;
	const picked: PhotoKey[] = [first];
	for (let step = 1; picked.length < count; step++) {
		const next = photoKeys[(index + step * 3) % photoKeys.length]!;
		if (!picked.includes(next)) picked.push(next);
	}
	return picked;
}

function contractorFor(
	project: SociosProject,
	disciplineName: string,
	index: number,
	status: BuiltPin["status"],
): ContractorKey | null {
	if (index % 4 === 3) return null;
	const serving = project.contractors.filter((key) => {
		const contractor = contractorPool[key];
		return (
			contractor.disciplines.includes(disciplineName) &&
			("deactivated" in contractor ? status === "completed" : true)
		);
	});
	return serving.length === 0 ? null : serving[index % serving.length]!;
}

function eventsFor(
	pin: Pick<BuiltPin, "status" | "contractor" | "photos" | "createdAt">,
	index: number,
	team: Author[],
	manager: Author,
): BuiltEvent[] {
	let at = pin.createdAt.getTime();
	const events: BuiltEvent[] = [];
	const add = (
		type: PinEventType,
		author: Author,
		hours: number,
		text?: string,
	) => {
		at += hours * HOUR_MS;
		events.push({ type, author, at: new Date(at), ...(text && { text }) });
	};
	const member = (offset: number) => team[(index + offset) % team.length]!;

	if (pin.photos.length > 0 && index % 4 === 0)
		add("photos_changed", member(0), 3 + (index % 3));
	if (index % 3 === 0) add("edited", member(1), 2);
	if (index % 5 === 0) add("moved", member(0), 1);
	if (pin.contractor && index % 2 === 0) add("contractor_changed", manager, 2);
	if (index % 5 < 2) {
		const comments = 1 + (index % 3 === 0 ? 1 : 0) + (index % 7 === 0 ? 1 : 0);
		for (let c = 0; c < comments; c++) {
			add(
				"comment",
				member(c + 1),
				2 + c,
				commentTexts[(index + c * 5) % commentTexts.length],
			);
		}
	}
	if (pin.status === "completed") {
		add("completed", member(2), 4);
		if (index % 4 === 0) {
			add("reopened", manager, 3);
			add("comment", manager, 1, "Refeito. Conferir de novo, por favor.");
			add("completed", member(2), 6);
		}
	} else if (index % 7 === 3) {
		add("completed", member(2), 4);
		add("reopened", manager, 5);
	}
	return events;
}

export function buildPins(project: SociosProject, now: Date): BuiltPin[] {
	const manager: Author = project.manager;
	const team: Author[] = [manager, ...project.assistants, "admin"];
	const { fromDaysAgo, toDaysAgo } = project.activityWindow;
	const slots = project.slots.flatMap((slot) =>
		Array.from({ length: slot.count }, () => slot),
	);
	const spanMs = (fromDaysAgo - toDaysAgo - 2) * DAY_MS;

	return slots.map((slot, index) => {
		const candidates = templatesFor(slot);
		const template = candidates[index % candidates.length]!;
		const available = new Set(roomNames(slot.layout));
		const room = template.rooms.find((name) => available.has(name))!;
		const status =
			project.delivered || index % 3 === 1 ? "completed" : "pending";
		const finalStatus = slot.onPreviousRevision ? "pending" : status;
		const createdAt = new Date(
			now.getTime() -
				fromDaysAgo * DAY_MS +
				Math.floor((spanMs * index) / Math.max(slots.length - 1, 1)) +
				(index % 7) * HOUR_MS,
		);
		const base = {
			status: finalStatus,
			contractor: contractorFor(
				project,
				template.discipline,
				index,
				finalStatus,
			),
			photos: photosFor(template, index),
			createdAt,
		} as const;
		const events = slot.onPreviousRevision
			? []
			: eventsFor(base, index, team, manager);
		const completions = events.filter((event) => event.type === "completed");
		const lastCompletion = completions.at(-1);
		return {
			slot,
			disciplineName: template.discipline,
			room,
			title: template.title,
			description: template.description,
			...pointIn(slot.layout, room, index),
			status: finalStatus,
			createdBy: team[index % (team.length - 1)]!,
			completedBy:
				finalStatus === "completed"
					? (lastCompletion?.author ?? manager)
					: null,
			createdAt,
			updatedAt: events.at(-1)?.at ?? createdAt,
			completedAt:
				finalStatus === "completed" ? (lastCompletion?.at ?? createdAt) : null,
			contractor: base.contractor,
			photos: base.photos,
			events,
		};
	});
}
