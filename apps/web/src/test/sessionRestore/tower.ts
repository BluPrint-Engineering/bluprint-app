import type { LocationDetail } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { expiringServer } from "@/test/sessionExpiry";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogApi } from "@/test/structureApi/disciplines";
import { writableApi } from "@/test/structureApi/writable";
import {
	ADMIN_PROJECT,
	CANCEL,
	newDisciplineEntry,
	newDisciplineInBatchEntry,
	reservationEntry,
	SAVE,
} from "./entries";
import {
	byRole,
	click,
	type Entry,
	type Page,
	pick,
	pressEscape,
	submitBeside,
	textField,
	user,
} from "./entry";

export function towerPage(remaining: number): Page {
	const towerA = tower(
		"Torre A",
		[floor("1º andar", ["101", "102"])],
		["Piscina"],
	);
	const [piscina] = towerA.commonAreas;
	if (!piscina) throw new Error("fixture");
	const structure = structureOf([towerA]);
	const details: Record<string, Partial<LocationDetail>> = {};
	const api = writableApi(ADMIN_PROJECT, structure, { remaining, details });
	const server = expiringServer(
		combine(
			catalogApi(ADMIN_PROJECT.id, structure, details).handler,
			api.handler,
		),
	);
	const base = `/api/projects/${ADMIN_PROJECT.id}`;
	const entries: Record<string, Entry> = {
		renameTower: {
			open: () => pick("Ações da torre", "Renomear torre"),
			...textField("Nome", "Torre Norte", "Torre A"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear a torre"],
			focusAfterCancel: byRole("button", "Ações da torre"),
			focusAfterSave: byRole("button", "Ações da torre"),
			request: `PATCH ${base}/locations/${towerA.id}`,
		},
		renameArea: {
			open: () => pick("Ações da área comum Piscina", "Renomear"),
			...textField("Nome", "Academia", "Piscina"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear a área comum"],
			focusAfterCancel: byRole("button", "Ações da área comum Piscina"),
			focusAfterSave: byRole("button", "Ações da área comum Academia"),
			request: `PATCH ${base}/locations/${piscina.id}`,
		},
		newDiscipline: newDisciplineEntry(base),
		newDisciplineInBatch: newDisciplineInBatchEntry(
			base,
			"Aplicar às unidades e áreas comuns",
		),
	};
	if (remaining > 0) {
		Object.assign(entries, {
			duplicateTower: {
				open: () => pick("Ações da torre", "Duplicar torre"),
				...textField("Nome", "Torre Z", "Torre B"),
				submit: click("button", "Duplicar"),
				cancel: CANCEL,
				shows: ["Duplicar a Torre A"],
				focusAfterCancel: byRole("button", "Ações da torre"),
				focusAfterSave: byRole("button", "Ações da torre"),
				request: `POST ${base}/structure`,
			},
			addArea: {
				open: click("button", "Adicionar área comum"),
				...textField("Adicionar área comum", "Academia", ""),
				submit: submitBeside("Adicionar área comum", "Adicionar"),
				cancel: CANCEL,
				shows: ["Adicionar área comum"],
				focusAfterCancel: byRole("button", "Adicionar área comum"),
				focusAfterSave: byRole("button", "Adicionar área comum"),
				request: `POST ${base}/structure`,
			},
			addAreaFromMenu: {
				open: () => pick("Ações da torre", "Adicionar área comum"),
				...textField("Adicionar área comum", "Academia", ""),
				submit: submitBeside("Adicionar área comum", "Adicionar"),
				cancel: CANCEL,
				shows: ["Adicionar área comum"],
				focusAfterCancel: byRole("button", "Ações da torre"),
				focusAfterSave: byRole("button", "Ações da torre"),
				request: `POST ${base}/structure`,
			},
		} satisfies Record<string, Entry>);
	} else {
		const duplicate = async () =>
			screen.findByRole("dialog", { name: "Duplicar a Torre A", hidden: true });
		const alter = async () =>
			within(await duplicate()).findByRole("button", {
				name: "Alterar reserva",
				hidden: true,
			});
		Object.assign(entries, {
			duplicateReservation: reservationEntry(
				async () => {
					await pick("Ações da torre", "Duplicar torre");
					await user.click(await alter());
				},
				alter,
				duplicate,
				["Duplicar a Torre A", "Alterar reserva"],
				pressEscape,
			),
			areaRowReservation: reservationEntry(
				click("button", "Alterar reserva"),
				byRole("button", "Alterar reserva"),
				byRole("button", "Adicionar área comum"),
				["Alterar reserva"],
			),
		} satisfies Record<string, Entry>);
	}
	return {
		path: `/projects/${ADMIN_PROJECT.id}/locations/${towerA.id}`,
		ready: () =>
			screen.findByRole("button", { name: "Ações da torre", hidden: true }),
		inline: ["Adicionar área comum"],
		entries,
		server,
	};
}
