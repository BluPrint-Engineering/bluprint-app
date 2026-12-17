import type {
	LocationDetail,
	ProjectSummary,
	TypologyList,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { nth } from "@/test/nth";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import {
	droppedRoom,
	floor,
	locationIn,
	room,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { roomNamesApi, structureApi } from "@/test/structureApi/structure";

export const OBRA: ProjectSummary = { ...project(3), name: "Casa Moinhos" };

export const ninth = floor(
	"9º andar",
	[{ name: "903", typology: "Tipologia A" }, "904"],
	["Hall"],
);

const towerA = tower("Torre A", [ninth], ["Salão de festas"]);

export const structure = structureOf([towerA, tower("Torre B")]);

export const unit903 = nth(ninth.units, 0);

export const sala = room("Sala", { fromType: true });

export const cozinha = room("Cozinha", { fromType: true });

export const sacada = room("Sacada", { fromType: true });

export const lavanderia = room("Lavanderia");

export const sacadaTaken = droppedRoom("Sacada");

export function unitDetail(own: Partial<LocationDetail> = {}): LocationDetail {
	const found = locationIn(structure, unit903.id, {
		[unit903.id]: { rooms: [sala, cozinha, sacada], ...own },
	});
	if (!found) throw new Error("Unit 903 is not in the structure.");
	return found;
}

interface Write {
	method: string;
	path: string;
	body: unknown;
}

type Answer = (write: Write) => Promise<Response> | undefined;

export function locationApi({
	details = {},
	summary = OBRA,
	typologies,
	usedNames = [],
	answer,
}: {
	details?: Record<string, Partial<LocationDetail>>;
	summary?: ProjectSummary;
	typologies?: TypologyList;
	usedNames?: string[];
	answer?: Answer;
} = {}) {
	const writes: Write[] = [];
	const base = `/api/projects/${OBRA.id}`;
	const handler: ApiHandler = combine(
		roomNamesApi(OBRA.id, usedNames),
		(url, init) => {
			const method = init?.method ?? "GET";
			if (method !== "GET" && url.pathname.startsWith(base)) {
				const write = {
					method,
					path: url.pathname.slice(base.length),
					body: init?.body ? (JSON.parse(String(init.body)) as unknown) : null,
				};
				writes.push(write);
				return answer?.(write);
			}
			if (url.pathname === `${base}/typologies` && typologies) {
				return json(typologies);
			}
			if (url.pathname === base) return json(summary);
			return undefined;
		},
		structureApi(OBRA.id, structure, details),
	);
	return { handler, writes };
}

const roomsList = () => screen.getByRole("list", { name: "Cômodos" });

export function roomNames() {
	return within(roomsList())
		.getAllByRole("listitem")
		.map((item) => item.textContent);
}

export async function openUnit(handler: ApiHandler) {
	const stubbed = stubApi(signedIn, { api: handler });
	renderAt(`/projects/${OBRA.id}/locations/${unit903.id}?tab=local`);
	await screen.findByRole("heading", { level: 1, name: "903" });
	return stubbed;
}

export async function openRoomMenu(name: string, action: string) {
	await userEvent.click(
		await screen.findByRole("button", { name: `Ações do cômodo ${name}` }),
	);
	await userEvent.click(await screen.findByRole("menuitem", { name: action }));
}

export const addField = () =>
	screen.getByRole("combobox", { name: "Adicionar cômodo" });

export const openAddField = () =>
	userEvent.click(screen.getByRole("button", { name: "Adicionar cômodo" }));
