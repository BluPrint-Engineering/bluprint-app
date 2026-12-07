import type {
	CreateStructureRequest,
	ProjectAccessRole,
} from "@bluprint/shared";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import { floor, structureOf, tower } from "@/test/structureApi/builders";

export const user = userEvent.setup({ delay: null });

export const EXHAUSTED = "A reserva da obra acabou.";

export function build() {
	const ninth = floor("9º andar", ["901", "902", "903", "904"], ["Hall"]);
	const basement = floor("Subsolo", [], ["Garagem"]);
	const towerA = tower("Torre A", [basement, ninth], ["Salão de festas"]);
	const towerB = tower("Torre B", [floor("1º andar", ["101", "102"])]);
	return {
		ninth,
		basement,
		towerA,
		towerB,
		several: structureOf([towerA, towerB], ["Guarita"]),
	};
}

export function obra(role: ProjectAccessRole = "manager", delivered = false) {
	return {
		...project(3, role, delivered ? "delivered" : "active"),
		name: "Casa Moinhos",
		units: { reserved: 112, used: 100 },
	};
}

export const pathOf = (id: string) => `/projects/${obra().id}/locations/${id}`;

export function sectionOf(title: string) {
	const section = screen
		.getByRole("heading", { level: 2, name: title })
		.closest("section");
	if (!section) throw new Error(`No section under "${title}".`);
	return section;
}

export function bodyOf(call: CreateStructureRequest | undefined) {
	const [entry] = call?.locations ?? [];
	if (!entry) throw new Error("No location was sent.");
	return entry;
}
