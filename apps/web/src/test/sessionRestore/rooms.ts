import type { LocationDetail } from "@bluprint/shared";
import { screen, within } from "@testing-library/react";
import { expect } from "vitest";
import { json } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import {
	droppedRoom,
	floor,
	locationIn,
	room,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogApi } from "@/test/structureApi/disciplines";
import { typologiesApi, typologyOf } from "@/test/structureApi/typologies";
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

export function roomsPage(holder: "unit" | "area", remaining: number): Page {
	const ninth = floor(
		"9º andar",
		[{ name: "903", typology: "Tipologia A", changes: 1 }],
		[{ name: "Hall", typology: "Hall padrão" }],
	);
	const towerA = tower("Torre A", [ninth]);
	const structure = structureOf([towerA]);
	const located = holder === "unit" ? ninth.units[0] : ninth.commonAreas[0];
	if (!located) throw new Error("fixture");
	const typeA = typologyOf("Tipologia A", ["Sala", "Cozinha"]);
	const typeB = typologyOf("Tipologia B", ["Suíte"]);
	const hallPadrao = typologyOf("Hall padrão", ["Sala", "Cozinha"], {
		locationType: "common_area",
	});
	const corredor = typologyOf("Corredor", ["Circulação"], {
		locationType: "common_area",
	});
	const typologies = [typeA, hallPadrao, typeB, corredor];
	const [current, other] =
		holder === "unit" ? [typeA, typeB] : [hallPadrao, corredor];
	const sala = room("Sala", { fromType: true });
	const lavanderia = room("Lavanderia");
	const own: Partial<LocationDetail> = {
		rooms: [sala, lavanderia],
		droppedRooms: [droppedRoom("Cozinha")],
		changes: 1,
	};
	const details: Record<string, Partial<LocationDetail>> = {
		[located.id]: own,
	};
	const base = `/api/projects/${ADMIN_PROJECT.id}`;
	const detail = () => json(locationIn(structure, located.id, details));
	const rooms = (url: URL, init?: RequestInit) => {
		const method = init?.method ?? "GET";
		const body = init?.body
			? (JSON.parse(String(init.body)) as Record<string, unknown>)
			: {};
		if (
			method === "POST" &&
			url.pathname === `${base}/locations/${located.id}/rooms`
		) {
			own.rooms = [
				...(own.rooms ?? []),
				{
					id: String(body.id),
					name: String(body.name),
					typologyRoomId: null,
					renamed: false,
				},
			];
			return detail();
		}
		const roomPath = new RegExp(`^${base}/rooms/([^/]+)$`).exec(url.pathname);
		if (roomPath && method === "PATCH") {
			own.rooms = (own.rooms ?? []).map((each) =>
				each.id === roomPath[1] ? { ...each, name: String(body.name) } : each,
			);
			return detail();
		}
		if (roomPath && method === "DELETE") {
			own.rooms = (own.rooms ?? []).filter((each) => each.id !== roomPath[1]);
			return detail();
		}
		if (
			method === "DELETE" &&
			url.pathname.startsWith(`${base}/locations/${located.id}/dropped-rooms/`)
		) {
			own.droppedRooms = [];
			return detail();
		}
		if (
			method === "POST" &&
			url.pathname === `${base}/locations/${located.id}/typology/reset`
		) {
			own.changes = 0;
			return detail();
		}
		if (
			method === "PUT" &&
			url.pathname === `${base}/locations/${located.id}/typology`
		) {
			const chosen = typologies.find((each) => each.id === body.typologyId);
			own.typology = chosen ? { id: chosen.id, name: chosen.name } : null;
			return detail();
		}
		return undefined;
	};
	const api = writableApi(ADMIN_PROJECT, structure, { remaining, details });
	const server = expiringServer(
		combine(
			rooms,
			typologiesApi(ADMIN_PROJECT.id, { typologies }),
			catalogApi(ADMIN_PROJECT.id, structure, details).handler,
			api.handler,
		),
	);
	const pageMenu =
		holder === "unit" ? "Ações da unidade" : "Ações da área comum";
	const entries: Record<string, Entry> = {
		rename: {
			open: () => pick(pageMenu, "Renomear"),
			...textField("Nome", holder === "unit" ? "950" : "Lobby", located.name),
			submit: SAVE,
			cancel: CANCEL,
			shows: [
				holder === "unit" ? "Renomear a unidade" : "Renomear a área comum",
			],
			focusAfterCancel: byRole("button", pageMenu),
			focusAfterSave: byRole("button", pageMenu),
			request: `PATCH ${base}/locations/${located.id}`,
		},
		addRoom: {
			open: click("button", "Adicionar cômodo"),
			...textField("Adicionar cômodo", "Copa", "", "combobox"),
			expectTyped: async () => {
				expect(
					await screen.findByRole("combobox", { name: "Adicionar cômodo" }),
				).toHaveValue("Copa");
				expect(screen.queryByRole("listbox")).toBeNull();
			},
			submit: submitBeside("Adicionar cômodo", "Adicionar"),
			cancel: click("button", "Fechar"),
			shows: ["Adicionar cômodo"],
			focusAfterCancel: byRole("button", "Adicionar cômodo"),
			focusAfterSave: byRole("combobox", "Adicionar cômodo"),
			afterSave: click("button", "Fechar"),
			request: `POST ${base}/locations/${located.id}/rooms`,
		},
		renameRoom: {
			open: () => pick("Ações do cômodo Lavanderia", "Renomear"),
			...textField("Nome", "Área de serviço", "Lavanderia"),
			submit: SAVE,
			cancel: CANCEL,
			shows: ["Renomear o cômodo"],
			focusAfterCancel: byRole("button", "Ações do cômodo Lavanderia"),
			focusAfterSave: byRole("button", "Ações do cômodo Área de serviço"),
			request: `PATCH ${base}/rooms/${lavanderia.id}`,
		},
		newDiscipline: newDisciplineEntry(base),
		newDisciplineInBatch: newDisciplineInBatchEntry(
			base,
			"Aplicar a outros locais",
		),
	};
	if (remaining > 0) {
		const radio = (name: string) => () =>
			screen.findByRole("radio", { name: new RegExp(`^${name}`) });
		entries.changeTypology = {
			open: click("button", "Trocar tipologia"),
			fill: async () => user.click(await radio(other.name)()),
			expectTyped: async () => expect(await radio(other.name)()).toBeChecked(),
			expectCurrent: async () =>
				expect(await radio(current.name)()).toBeChecked(),
			submit: click("button", "Trocar"),
			cancel: CANCEL,
			shows: [
				holder === "unit"
					? "Trocar a tipologia da 903"
					: "Trocar a tipologia da área comum Hall",
			],
			focusAfterCancel: byRole("button", "Trocar tipologia"),
			focusAfterSave: byRole("button", "Trocar tipologia"),
			request: `PUT ${base}/locations/${located.id}/typology`,
		};
	}
	if (holder === "unit" && remaining > 0) {
		Object.assign(entries, {
			duplicate: {
				open: () => pick(pageMenu, "Duplicar unidade"),
				...textField("Nome", "960", "904"),
				submit: click("button", "Duplicar"),
				cancel: CANCEL,
				shows: ["Duplicar a unidade 903"],
				focusAfterCancel: byRole("button", pageMenu),
				focusAfterSave: byRole("button", pageMenu),
				request: `POST ${base}/structure`,
			},
		} satisfies Record<string, Entry>);
	}
	if (holder === "unit" && remaining === 0) {
		const duplicate = async () =>
			screen.findByRole("dialog", {
				name: "Duplicar a unidade 903",
				hidden: true,
			});
		const alter = async () =>
			within(await duplicate()).findByRole("button", {
				name: "Alterar reserva",
				hidden: true,
			});
		entries.duplicateReservation = reservationEntry(
			async () => {
				await pick(pageMenu, "Duplicar unidade");
				await user.click(await alter());
			},
			alter,
			duplicate,
			["Duplicar a unidade 903", "Alterar reserva"],
			pressEscape,
		);
	}
	return {
		path: `/projects/${ADMIN_PROJECT.id}/locations/${located.id}?tab=local`,
		ready: () => screen.findByRole("button", { name: pageMenu, hidden: true }),
		inline: ["Adicionar cômodo"],
		entries,
		server,
	};
}
