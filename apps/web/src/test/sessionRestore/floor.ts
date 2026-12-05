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
} from "./entry";

export function floorPage(remaining: number): Page {
	const ninth = floor("9º andar", ["901", "902"], ["Hall"]);
	const towerA = tower("Torre A", [ninth]);
	const [unit901, unit902] = ninth.units;
	const [hall] = ninth.commonAreas;
	if (!unit901 || !unit902 || !hall) throw new Error("fixture");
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
	const nth = (index: number) => async () => {
		const buttons = await screen.findAllByRole("button", {
			name: "Alterar reserva",
		});
		const button = buttons[index];
		if (!button) throw new Error(`no Alterar reserva ${index}`);
		return button;
	};
	const insideDuplicate = (title: string) => async () =>
		within(
			await screen.findByRole("dialog", { name: title, hidden: true }),
		).findByRole("button", { name: "Alterar reserva", hidden: true });
	const entries: Record<string, Entry> = {
		renameFloor: {
			open: () => pick("Ações do andar", "Renomear andar"),
			...textField("Nome", "Andar 9A", "9º andar"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear o andar"],
			focusAfterCancel: byRole("button", "Ações do andar"),
			focusAfterSave: byRole("button", "Ações do andar"),
			request: `PATCH ${base}/locations/${ninth.id}`,
		},
		renameUnit: {
			open: () => pick("Ações da unidade 902", "Renomear"),
			...textField("Nome", "950", "902"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear a unidade"],
			focusAfterCancel: byRole("button", "Ações da unidade 902"),
			focusAfterSave: byRole("button", "Ações da unidade 950"),
			request: `PATCH ${base}/locations/${unit902.id}`,
		},
		renameArea: {
			open: () => pick("Ações da área comum Hall", "Renomear"),
			...textField("Nome", "Lobby", "Hall"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear a área comum"],
			focusAfterCancel: byRole("button", "Ações da área comum Hall"),
			focusAfterSave: byRole("button", "Ações da área comum Lobby"),
			request: `PATCH ${base}/locations/${hall.id}`,
		},
		newDiscipline: newDisciplineEntry(base),
		newDisciplineInBatch: newDisciplineInBatchEntry(
			base,
			"Aplicar às unidades e áreas comuns",
		),
	};
	if (remaining > 0) {
		Object.assign(entries, {
			duplicateFloor: {
				open: () => pick("Ações do andar", "Duplicar andar"),
				...textField("Nome", "Andar 9B", "10º andar"),
				submit: click("button", "Duplicar"),
				cancel: CANCEL,
				shows: ["Duplicar o 9º andar"],
				focusAfterCancel: byRole("button", "Ações do andar"),
				focusAfterSave: byRole("button", "Ações do andar"),
				request: `POST ${base}/structure`,
			},
			duplicateUnit: {
				open: () => pick("Ações da unidade 901", "Duplicar unidade"),
				...textField("Nome", "960", "903"),
				submit: click("button", "Duplicar"),
				cancel: CANCEL,
				shows: ["Duplicar a unidade 901"],
				focusAfterCancel: byRole("button", "Ações da unidade 901"),
				focusAfterSave: byRole("button", "Ações da unidade 901"),
				request: `POST ${base}/structure`,
			},
			addUnit: {
				open: click("button", "Adicionar unidade"),
				...textField("Adicionar unidade", "950", "903"),
				submit: submitBeside("Adicionar unidade", "Adicionar"),
				cancel: CANCEL,
				shows: ["Adicionar unidade"],
				focusAfterCancel: byRole("button", "Adicionar unidade"),
				focusAfterSave: byRole("button", "Adicionar unidade"),
				request: `POST ${base}/structure`,
			},
			addArea: {
				open: click("button", "Adicionar área comum"),
				...textField("Adicionar área comum", "Depósito", ""),
				submit: submitBeside("Adicionar área comum", "Adicionar"),
				cancel: CANCEL,
				shows: ["Adicionar área comum"],
				focusAfterCancel: byRole("button", "Adicionar área comum"),
				focusAfterSave: byRole("button", "Adicionar área comum"),
				request: `POST ${base}/structure`,
			},
		} satisfies Record<string, Entry>);
	} else {
		Object.assign(entries, {
			duplicateFloorReservation: reservationEntry(
				async () => {
					await pick("Ações do andar", "Duplicar andar");
					await (await insideDuplicate("Duplicar o 9º andar")()).click();
				},
				insideDuplicate("Duplicar o 9º andar"),
				byRole("dialog", "Duplicar o 9º andar"),
				["Duplicar o 9º andar", "Alterar reserva"],
				pressEscape,
			),
			duplicateUnitReservation: reservationEntry(
				async () => {
					await pick("Ações da unidade 901", "Duplicar unidade");
					await (await insideDuplicate("Duplicar a unidade 901")()).click();
				},
				insideDuplicate("Duplicar a unidade 901"),
				byRole("dialog", "Duplicar a unidade 901"),
				["Duplicar a unidade 901", "Alterar reserva"],
				pressEscape,
			),
			unitRowReservation: reservationEntry(
				async () => (await nth(0)()).click(),
				nth(0),
				byRole("button", "Adicionar unidade"),
				["Alterar reserva"],
			),
			areaRowReservation: reservationEntry(
				async () => (await nth(1)()).click(),
				nth(1),
				byRole("button", "Adicionar área comum"),
				["Alterar reserva"],
			),
		} satisfies Record<string, Entry>);
	}
	return {
		path: `/projects/${ADMIN_PROJECT.id}/locations/${ninth.id}`,
		ready: () =>
			screen.findByRole("button", { name: "Ações do andar", hidden: true }),
		inline: ["Adicionar unidade", "Adicionar área comum"],
		entries,
		server,
	};
}
