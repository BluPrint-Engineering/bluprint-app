import { screen } from "@testing-library/react";
import { expiringServer } from "@/test/sessionExpiry";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";
import { ADMIN_PROJECT, CANCEL, reservationEntry, SAVE } from "./entries";
import {
	byRole,
	click,
	type Entry,
	type Page,
	pick,
	submitBeside,
	textField,
} from "./entry";

export function facadePage(state: "free" | "exhausted" | "blank"): Page {
	const structure =
		state === "blank"
			? structureOf([])
			: structureOf(
					[tower("Torre A", [floor("1º andar", ["101"])]), tower("Torre B")],
					["Guarita"],
				);
	const guarita = structure.commonAreas[0];
	const api = writableApi(ADMIN_PROJECT, structure, {
		remaining: state === "exhausted" ? 0 : 100,
	});
	const server = expiringServer(api.handler);
	const base = `/api/projects/${ADMIN_PROJECT.id}`;
	const path = `/projects/${ADMIN_PROJECT.id}`;
	if (state === "blank") {
		return {
			path,
			ready: () => screen.findByRole("heading", { level: 1, hidden: true }),
			inline: ["Nome da torre"],
			entries: {
				addTower: {
					open: click("button", "Adicionar uma torre por vez"),
					...textField("Nome da torre", "Torre Z", "Torre A"),
					submit: submitBeside("Nome da torre", "Adicionar"),
					cancel: CANCEL,
					shows: ["Nome da torre"],
					focusAfterCancel: byRole("button", "Adicionar uma torre por vez"),
					focusAfterSave: byRole("button", "Adicionar"),
					request: `POST ${base}/structure`,
				},
			},
			server,
		};
	}
	if (!guarita) throw new Error("fixture");
	const entries: Record<string, Entry> = {
		addTower: {
			open: () => pick("Adicionar", "Torre"),
			...textField("Nome da torre", "Torre Z", "Torre C"),
			submit: submitBeside("Nome da torre", "Adicionar"),
			cancel: CANCEL,
			shows: ["Nome da torre"],
			focusAfterCancel: byRole("button", "Adicionar"),
			focusAfterSave: byRole("button", "Adicionar"),
			request: `POST ${base}/structure`,
		},
		renameArea: {
			open: () => pick("Ações da área comum Guarita", "Renomear"),
			...textField("Nome", "Portaria", "Guarita"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear a área comum"],
			focusAfterCancel: byRole("button", "Ações da área comum Guarita"),
			focusAfterSave: byRole("button", "Ações da área comum Portaria"),
			request: `PATCH ${base}/locations/${guarita.id}`,
		},
	};
	if (state === "free") {
		Object.assign(entries, {
			addArea: {
				open: click("button", "Adicionar área comum"),
				...textField("Adicionar área comum", "Portaria", ""),
				submit: submitBeside("Adicionar área comum", "Adicionar"),
				cancel: CANCEL,
				shows: ["Adicionar área comum"],
				focusAfterCancel: byRole("button", "Adicionar área comum"),
				focusAfterSave: byRole("button", "Adicionar área comum"),
				request: `POST ${base}/structure`,
			},
			addAreaFromMenu: {
				open: () => pick("Adicionar", "Área comum da obra"),
				...textField("Adicionar área comum", "Portaria", ""),
				submit: submitBeside("Adicionar área comum", "Adicionar"),
				cancel: CANCEL,
				shows: ["Adicionar área comum"],
				focusAfterCancel: byRole("button", "Adicionar"),
				focusAfterSave: byRole("button", "Adicionar"),
				request: `POST ${base}/structure`,
			},
		} satisfies Record<string, Entry>);
	} else {
		entries.areaRowReservation = reservationEntry(
			click("button", "Alterar reserva"),
			byRole("button", "Alterar reserva"),
			byRole("button", "Adicionar área comum"),
			["Alterar reserva"],
		);
	}
	return {
		path,
		ready: () => screen.findByRole("heading", { name: "Torres", hidden: true }),
		inline: ["Nome da torre", "Adicionar área comum"],
		entries,
		server,
	};
}
