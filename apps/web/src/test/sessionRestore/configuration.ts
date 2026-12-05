import { screen } from "@testing-library/react";
import { expect } from "vitest";
import { uuidV7 } from "@/lib/uuidV7";
import { json } from "@/test/renderApp";
import { expiringServer } from "@/test/sessionExpiry";
import { structureOf } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { structureApi } from "@/test/structureApi/structure";
import { typologyOf, typologyServer } from "@/test/structureApi/typologies";
import { writableApi } from "@/test/structureApi/writable";
import { ADMIN_PROJECT, CANCEL, reservationEntry, SAVE } from "./entries";
import { byRole, click, type Page, pick, textField, user } from "./entry";

export function configurationPage(): Page {
	const api = writableApi(ADMIN_PROJECT, structureOf([]), { remaining: 0 });
	const base = `/api/projects/${ADMIN_PROJECT.id}`;
	const typeA = typologyOf("Tipologia A", ["Sala"]);
	const typologies = typologyServer(ADMIN_PROJECT.id, [typeA]);
	const changedAlert = async () => {
		await screen.findByText("A Tipologia A mudou");
	};
	const staleRestore = {
		saveElsewhere: () =>
			typologies.saveElsewhere(typeA.id, {
				rooms: [...typeA.rooms, { id: uuidV7(), name: "Cozinha" }],
			}),
		expectChangedAlert: changedAlert,
		sentVersions: () =>
			typologies.writes.map(
				({ body }) => (body as { version: unknown }).version,
			),
	};
	const renameProject = (url: URL, init?: RequestInit) => {
		if (url.pathname !== base || init?.method !== "PATCH") return undefined;
		const body = JSON.parse(String(init.body)) as { name: string };
		api.state.summary = { ...api.state.summary, name: body.name };
		return json(api.state.summary);
	};
	const server = expiringServer(
		combine(
			renameProject,
			typologies.handler,
			structureApi(ADMIN_PROJECT.id, structureOf([])),
			api.handler,
		),
	);
	const tags = () => screen.queryAllByRole("button", { name: /^Tirar / });
	return {
		path: `/projects/${ADMIN_PROJECT.id}/configuration`,
		ready: () =>
			screen.findByRole("heading", { name: "Dados da obra", hidden: true }),
		inline: ["Nome da obra", "Novo cômodo"],
		entries: {
			renameProject: {
				open: click("button", "Renomear"),
				...textField("Nome da obra", "Casa Nova", "Casa Moinhos"),
				submit: SAVE,
				cancel: CANCEL,
				shows: ["Nome da obra"],
				focusAfterCancel: byRole("button", "Renomear"),
				focusAfterSave: byRole("button", "Renomear"),
				request: `PATCH ${base}`,
			},
			reservation: {
				...reservationEntry(
					click("button", "Alterar reserva"),
					byRole("button", "Alterar reserva"),
					byRole("button", "Alterar reserva"),
					["Alterar reserva"],
				),
				openedByAddress: true,
			},
			createTypology: {
				open: click("button", "Nova tipologia"),
				...textField("Nome", "Tipologia C", ""),
				submit: click("button", "Criar"),
				cancel: CANCEL,
				shows: ["Nova tipologia"],
				focusAfterCancel: byRole("button", "Nova tipologia"),
				focusAfterSave: byRole("combobox", "Novo cômodo da Tipologia C"),
				afterSave: CANCEL,
				request: `POST ${base}/typologies`,
			},
			createCommonAreaTypology: {
				open: click("button", "Nova tipologia de área comum"),
				...textField("Nome", "Corredor", ""),
				submit: click("button", "Criar"),
				cancel: CANCEL,
				shows: ["Nova tipologia de área comum"],
				focusAfterCancel: byRole("button", "Nova tipologia de área comum"),
				focusAfterSave: byRole("combobox", "Novo cômodo da Corredor"),
				afterSave: CANCEL,
				request: `POST ${base}/typologies`,
			},
			renameTypology: {
				open: () => pick("Ações da Tipologia A", "Renomear"),
				...textField("Nome", "Tipologia Z", "Tipologia A"),
				submit: SAVE,
				cancel: CANCEL,
				shows: ["Renomear a tipologia"],
				focusAfterCancel: byRole("button", "Ações da Tipologia A"),
				focusAfterSave: byRole("button", "Ações da Tipologia Z"),
				request: `PATCH ${base}/typologies/${typeA.id}`,
				staleRestore,
			},
			copyTypology: {
				open: () => pick("Ações da Tipologia A", "Copiar"),
				...textField("Nome da cópia", "Tipologia Z", "Tipologia A (cópia)"),
				submit: click("button", "Copiar"),
				cancel: CANCEL,
				shows: ["Copiar Tipologia A"],
				focusAfterCancel: byRole("button", "Ações da Tipologia A"),
				focusAfterSave: () =>
					screen.findByRole("button", { name: /^Tipologia Z/ }),
				request: `POST ${base}/typologies`,
			},
			editRooms: {
				open: () => pick("Ações da Tipologia A", "Editar cômodos"),
				fill: async () => {
					await user.type(
						await screen.findByRole("combobox", {
							name: "Novo cômodo da Tipologia A",
						}),
						"Lavabo{Enter}",
					);
					await user.click(
						await screen.findByRole("button", { name: "Tirar Sala" }),
					);
				},
				expectTyped: async () => {
					await screen.findByRole("combobox", {
						name: "Novo cômodo da Tipologia A",
					});
					expect(tags().map((tag) => tag.getAttribute("aria-label"))).toEqual([
						"Tirar Lavabo",
					]);
					expect(screen.getByText("Novo")).toBeInTheDocument();
					for (const create of [
						"Nova tipologia",
						"Nova tipologia de área comum",
					]) {
						expect(
							screen.getByRole("button", { name: create }),
						).toHaveAttribute("aria-disabled", "true");
					}
				},
				expectCurrent: async () => {
					await screen.findByRole("combobox", {
						name: "Novo cômodo da Tipologia A",
					});
					expect(tags().map((tag) => tag.getAttribute("aria-label"))).toEqual([
						"Tirar Sala",
					]);
				},
				submit: SAVE,
				cancel: CANCEL,
				shows: ["Novo cômodo"],
				focusAfterCancel: byRole("button", "Ações da Tipologia A"),
				focusAfterSave: byRole("button", "Ações da Tipologia A"),
				request: `PATCH ${base}/typologies/${typeA.id}`,
				staleRestore,
			},
		},
		server,
	};
}
