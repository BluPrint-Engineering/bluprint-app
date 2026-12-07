import type { ProjectAccessRole } from "@bluprint/shared";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import {
	numberedFloors,
	structureOf,
	tower,
} from "@/test/structureApi/builders";

export const user = userEvent.setup({ delay: null });

export function obra(role: ProjectAccessRole = "manager", delivered = false) {
	return {
		...project(7, role, delivered ? "delivered" : "active"),
		name: "Casa Moinhos",
	};
}

export const OBRA_PATH = `/projects/${obra().id}`;

export function singleTower() {
	return structureOf(
		[tower("Torre A", numberedFloors(1, 2, 2), ["Salão de festas"])],
		["Guarita"],
	);
}

export function sectionOf(title: string) {
	const section = screen
		.getByRole("heading", { level: 2, name: title })
		.closest("section");
	if (!section) throw new Error(`No section under "${title}".`);
	return section;
}

export async function openAddMenu() {
	await user.click(await screen.findByRole("button", { name: "Adicionar" }));
}
