import type {
	Contractor,
	Discipline,
	ListedPlan,
	ProjectSummary,
	Room,
} from "@bluprint/shared";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, vi } from "vitest";
import { api, ninth, OBRA, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";
import { catalogDiscipline } from "@/test/structureApi/disciplines";
import { nextId } from "@/test/structureApi/ids";
import { planFile } from "./planImageLink";

export const general = catalogDiscipline("Geral", { type: "general" });
export const plumbing = {
	...catalogDiscipline("Hidráulica", { type: "base" }),
	color: "#2563EB",
};
export const electric = {
	...catalogDiscipline("Elétrica", { type: "base" }),
	color: "#D97706",
};
const catalog: Discipline[] = [general, plumbing, electric];
export const unit = nth(ninth.units, 0);

function room(name: string): Room {
	return { id: nextId(), name, typologyRoomId: nextId(), renamed: false };
}
export const [living, kitchen, bathroom] = [
	room("Sala"),
	room("Cozinha"),
	room("Banheiro social"),
];

export function contractor(
	name: string,
	disciplineId: string,
	active = true,
): Contractor {
	return {
		id: nextId(),
		name,
		active,
		deactivatedAt: active ? null : "2026-11-02T13:00:00Z",
		deactivatedBy: active ? null : "ana-ribeiro",
		disciplineIds: [disciplineId],
		pendingPins: 0,
	};
}
export const wack = contractor("Wack Hidráulica", plumbing.id);
export const luz = contractor("Luz Forte Elétrica", electric.id);

export function plan(name: string, disciplineId: string): ListedPlan {
	return {
		id: nextId(),
		locationId: unit.id,
		disciplineId,
		...planFile(),
		width: 1600,
		height: 1131,
		name,
		uploadedBy: "ana-ribeiro",
		uploadedAt: "2026-12-14T17:30:00Z",
		supersededAt: null,
		pendingPins: 0,
	};
}

let pinNumber = 0;
export const nextPinNumber = () => ++pinNumber;

export function pin(
	onPlan: ListedPlan,
	fields: {
		title: string;
		disciplineId?: string;
		roomId: string | null;
		contractorId: string | null;
		photoCount?: number;
		status?: "pending" | "completed";
		x?: number;
		y?: number;
	},
) {
	return {
		id: nextId(),
		projectId: OBRA.id,
		planId: onPlan.id,
		locationId: unit.id,
		number: nextPinNumber(),
		disciplineId: fields.disciplineId ?? onPlan.disciplineId,
		roomId: fields.roomId,
		contractorId: fields.contractorId,
		title: fields.title,
		x: fields.x ?? 0.4,
		y: fields.y ?? 0.6,
		status: fields.status ?? "pending",
		photoCount: fields.photoCount ?? 1,
	};
}
export type PinItem = ReturnType<typeof pin>;

export const geral = plan("Planta baixa 901", general.id);
export const water = plan("Hidráulica 901", plumbing.id);
export const power = plan("Elétrica 901", electric.id);

export type Read = "pins" | "contractors";

export interface PlanScreen {
	plans: ListedPlan[];
	pins: PinItem[];
	reads?: Partial<Record<Read, () => Promise<Response>>>;
	contractors?: Contractor[];
	rooms?: Room[];
	summary?: ProjectSummary;
	disciplinesApply?: boolean;
	writes?: ApiHandler;
}

export function planPinsApi({
	plans,
	pins,
	reads = {},
	contractors = [wack, luz],
	rooms = [living, kitchen, bathroom],
	summary = OBRA,
	disciplinesApply = true,
	writes = () => undefined,
}: PlanScreen): ApiHandler {
	const base = `/api/projects/${summary.id}`;
	return combine(
		writes,
		(url) => {
			if (url.pathname === `${base}/disciplines`)
				return json({ items: catalog });
			if (url.pathname === `${base}/contractors`)
				return reads.contractors?.() ?? json({ items: contractors });
			if (url.pathname === `${base}/locations/${unit.id}/plans`)
				return json({ items: plans });
			const onPlan = /\/plans\/([^/]+)\/pins$/.exec(url.pathname)?.[1];
			if (onPlan) {
				if (reads.pins) return reads.pins();
				const everyStatus = url.searchParams.get("status") === "all";
				return json({
					items: pins.filter(
						(p) =>
							p.planId === onPlan && (everyStatus || p.status === "pending"),
					),
				});
			}
		},
		api(several, summary, {
			[unit.id]: {
				rooms,
				disciplines: [plumbing, electric].map(({ id, name }) => ({
					id,
					name,
					applies: disciplinesApply,
				})),
			},
		}),
	);
}

export function openPlanScreen(screen: PlanScreen, path = pathOf(unit.id)) {
	const stub = stubApi(signedIn, { api: planPinsApi(screen) });
	renderAt(path);
	return stub;
}

export const planRegion = (name: string) =>
	screen.findByRole("region", { name: `Planta: ${name}` });

export const pinsReadIn = () =>
	waitFor(() =>
		expect(
			screen.queryByRole("radiogroup", { name: "Mostrar" }) ??
				screen.queryByRole("form", { name: "Pin novo" }) ??
				screen.queryByRole("heading", { name: /^Mover pin \d+$/ }),
		).toBeInTheDocument(),
	);

const RECT = { left: 0, top: 0, width: 1000, height: 707 };

export async function tapPlan(name: string, x: number, y: number) {
	const drawing = within(await planRegion(name)).getByRole("img", {
		name: `Planta: ${name}`,
	});
	await pinsReadIn();
	const box = drawing.parentElement;
	if (!box) throw new Error("The plan image has no box");
	vi.spyOn(box, "getBoundingClientRect").mockReturnValue({
		...RECT,
		right: RECT.width,
		bottom: RECT.height,
		x: 0,
		y: 0,
		toJSON: () => ({}),
	});
	fireEvent.click(drawing, {
		clientX: x * RECT.width,
		clientY: y * RECT.height,
	});
}
