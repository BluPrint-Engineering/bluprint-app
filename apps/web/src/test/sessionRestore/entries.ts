import type { ProjectSummary } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { expect } from "vitest";
import { project } from "@/test/projectsApi";

import { byRole, click, type Entry, textField, user } from "./entry";

export const ADMIN_PROJECT: ProjectSummary = {
	...project(3, "admin"),
	name: "Casa Moinhos",
	units: { reserved: 2, used: 2 },
};

export const SAVE = click("button", "Salvar");
export const CANCEL = click("button", "Cancelar");

export function newDisciplineEntry(base: string): Entry {
	const name = textField("Nome", "Gesso", "");
	const everywhere = () =>
		screen.findByRole("radio", { name: "Em todas as unidades e áreas comuns" });
	return {
		open: click("button", "Nova disciplina"),
		fill: async () => {
			await name.fill();
			await user.click(await everywhere());
		},
		expectTyped: async () => {
			await name.expectTyped();
			expect(await everywhere()).toBeChecked();
		},
		expectCurrent: async () => {
			await name.expectCurrent();
			expect(await everywhere()).not.toBeChecked();
		},
		submit: click("button", "Criar"),
		cancel: CANCEL,
		shows: ["Nova disciplina"],
		focusAfterCancel: byRole("button", "Nova disciplina"),
		focusAfterSave: byRole("button", "Nova disciplina"),
		request: `POST ${base}/disciplines`,
	};
}

export async function closeBatch() {
	const batch = screen.queryByRole("dialog", { name: "Disciplinas em lote" });
	if (batch) {
		await user.click(within(batch).getByRole("button", { name: "Cancelar" }));
	}
}

export function newDisciplineInBatchEntry(base: string, opener: string): Entry {
	return {
		...newDisciplineEntry(base),
		open: async () => {
			await click("button", opener)();
			await click("button", "Nova disciplina")();
		},
		exit: closeBatch,
	};
}

export function reservationEntry(
	open: () => Promise<void>,
	opener: () => Promise<HTMLElement>,
	afterSave: () => Promise<HTMLElement>,
	shows: string[],
	exit?: () => Promise<void>,
): Entry {
	return {
		open,
		...textField("Unidades reservadas", "5", "2"),
		submit: SAVE,
		cancel: CANCEL,
		...(exit && { exit }),
		shows,
		focusAfterCancel: opener,
		focusAfterSave: afterSave,
		request: `PATCH /api/projects/${ADMIN_PROJECT.id}/units`,
	};
}
