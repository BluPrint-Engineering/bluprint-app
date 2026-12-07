import type { ProjectSummary } from "@bluprint/shared";
import { onlineManager } from "@tanstack/react-query";
import { vi } from "vitest";
import { project } from "@/test/projectsApi";
import { type ApiHandler, json } from "@/test/renderApp";
import {
	emptyStructure,
	floor,
	numberedFloors,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { structureApi } from "@/test/structureApi/structure";

export const OBRA = project(7);

export const OBRA_PATH = `/projects/${OBRA.id}`;

export function projectApi(
	summary: ProjectSummary,
	structure = emptyStructure,
): ApiHandler {
	return combine(
		(url) =>
			url.pathname === `/api/projects/${summary.id}`
				? json(summary)
				: undefined,
		structureApi(summary.id, structure),
	);
}

export function casaMoinhos() {
	return structureOf(
		[
			tower(
				"Torre A",
				[
					floor("Térreo", [], ["Hall de entrada"]),
					...numberedFloors(1, 3, 4),
					floor("Cobertura", ["1301", "1302"], ["Terraço"]),
				],
				["Salão de festas"],
			),
			tower("Torre B", numberedFloors(1, 10, 2)),
		],
		["Guarita"],
	);
}

export function resetGlobalsAndConnection() {
	vi.unstubAllGlobals();
	onlineManager.setOnline(true);
}
