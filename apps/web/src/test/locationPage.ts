import type {
	LocationDetail,
	ProjectSummary,
	Structure,
} from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { project } from "@/test/projectsApi";
import { type ApiHandler, json } from "@/test/renderApp";
import {
	floor,
	numberedFloors,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { structureApi } from "@/test/structureApi/structure";

export const OBRA = { ...project(3), name: "Casa Moinhos" };

export const LOCKED =
	"A obra foi entregue: a estrutura não pode mais ser alterada.";

export const ground = floor("Térreo", [], ["Hall de entrada", "Depósito"]);

export const ninth = floor("9º andar", ["901", "902", "903", "904"], ["Hall"]);

export const twelfth = floor(
	"12º andar",
	["1201", "1202"],
	["Hall", "Terraço"],
);

const cobertura = floor("Cobertura", ["1301"]);

export const basement = floor("Subsolo", [], ["Garagem"]);

export const towerA = tower(
	"Torre A",
	[basement, ground, ninth, twelfth, cobertura],
	["Salão de festas"],
);

export const towerB = tower("Torre B", numberedFloors(1, 2, 2));

export const emptyTower = tower("Torre C", [], ["Churrasqueira"]);

export const several = structureOf([towerA, towerB, emptyTower], ["Guarita"]);

export const single = structureOf([towerA], ["Guarita"]);

export function pathOf(id: string, tab?: "local") {
	return `/projects/${OBRA.id}/locations/${id}${tab ? `?tab=${tab}` : ""}`;
}

export function api(
	structure: Structure,
	summary: ProjectSummary = OBRA,
	details: Record<string, Partial<LocationDetail>> = {},
): ApiHandler {
	return combine(
		(url) =>
			url.pathname === `/api/projects/${summary.id}`
				? json(summary)
				: undefined,
		structureApi(summary.id, structure, details),
	);
}

export function sectionOf(title: string) {
	const section = screen
		.getByRole("heading", { level: 2, name: title })
		.closest("section");
	if (!section) throw new Error(`No section under "${title}".`);
	return section;
}

export function rowStartingWith(facade: HTMLElement, label: string) {
	const row = within(facade)
		.getAllByRole("listitem")
		.find((candidate) => candidate.textContent?.startsWith(label));
	if (!row) throw new Error(`No façade row starting with "${label}".`);
	return row;
}

export const typed = floor("5º andar", [
	{ name: "501", typology: "Tipologia A", changes: 2 },
	{ name: "502", typology: "Tipologia B", changes: 1 },
	{ name: "503", typology: "Tipologia A" },
	"504",
]);

export const typedTower = tower("Torre T", [typed], ["Salão de festas"]);

export const typedStructure = structureOf([typedTower, towerB], ["Guarita"]);
