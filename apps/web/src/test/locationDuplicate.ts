import type { ProjectAccessRole } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { project } from "@/test/projectsApi";
import { floor, structureOf, tower } from "@/test/structureApi/builders";

export const user = userEvent.setup({ delay: null });

export const plain = (text: string | null) => text?.replaceAll(" ", " ");

export function build() {
	const ninth = floor(
		"9º andar",
		[
			{ name: "901", typology: "Tipologia A" },
			{ name: "902", typology: "Tipologia A" },
			"903",
			"904",
		],
		["Hall"],
	);
	const tenth = floor("10º andar", ["1001", "1002"]);
	const towerA = tower("Torre A", [ninth, tenth], ["Salão de festas"]);
	const towerB = tower("Torre B", [floor("1º andar", ["101", "102"])]);
	return {
		ninth,
		tenth,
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

export async function openDuplicate(menuName: string, itemName: string) {
	await user.click(await screen.findByRole("button", { name: menuName }));
	await user.click(await screen.findByRole("menuitem", { name: itemName }));
	return screen.findByRole("dialog");
}

export const nameField = (dialog: HTMLElement) =>
	within(dialog).getByRole("textbox", { name: "Nome" });

export async function typeName(dialog: HTMLElement, name: string) {
	const field = nameField(dialog);
	await user.clear(field);
	await user.type(field, name);
}

export const submit = (dialog: HTMLElement) =>
	user.click(within(dialog).getByRole("button", { name: "Duplicar" }));
