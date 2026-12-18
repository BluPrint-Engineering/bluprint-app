import {
	type LayoutName,
	layouts,
	type PlanDiscipline,
	planFileName,
} from "./socios-layouts";

export type PlanFileDiscipline = PlanDiscipline | "impermeabilizacao";

export interface PlanFile {
	layout: LayoutName;
	discipline: PlanFileDiscipline;
	fileName: string;
}

const drawn: [LayoutName, PlanFileDiscipline[]][] = [
	["apto2d", ["geral", "hidraulica", "eletrica"]],
	["apto3d", ["geral", "hidraulica", "eletrica"]],
	["salao", ["geral"]],
	["studio", ["geral"]],
	["apto1d", ["geral"]],
	["hall", ["geral"]],
	["piscina", ["geral", "impermeabilizacao"]],
	["casaTerrea", ["geral"]],
	["sobrado", ["geral"]],
];

export const planFiles: PlanFile[] = drawn.flatMap(([layout, disciplines]) =>
	disciplines.map((discipline) => ({
		layout,
		discipline,
		fileName: planFileName(layouts[layout].key, discipline),
	})),
);

export function planFileOf(
	layout: LayoutName,
	discipline: PlanFileDiscipline,
): PlanFile {
	const found = planFiles.find(
		(file) => file.layout === layout && file.discipline === discipline,
	);
	if (!found) {
		throw new Error(`No plan file is drawn for ${layout} ${discipline}.`);
	}
	return found;
}
