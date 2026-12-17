import { onlineManager } from "@tanstack/react-query";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { project } from "@/test/projectsApi";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { signInAgain } from "@/test/sessionExpiry";
import {
	disciplineOf,
	floor,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { disciplinesApi } from "@/test/structureApi/disciplines";
import { structureApi } from "@/test/structureApi/structure";
import {
	configurationSectionsApi,
	typologyOf,
} from "@/test/structureApi/typologies";
import { writableApi } from "@/test/structureApi/writable";

const OBRA = { ...project(7), name: "Casa Moinhos" };

const CONFIG = `/projects/${OBRA.id}/configuration`;

describe("actions that must not come back", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		onlineManager.setOnline(true);
	});

	test("does not open the add form for an undone removal after signing back in", async () => {
		const ninth = floor("9º andar", ["901", "902"]);
		const obra = { ...project(3, "manager"), name: "Casa Moinhos" };
		const api = writableApi(obra, structureOf([tower("Torre A", [ninth])]), {
			create: () => json({}, 401),
		});
		const stub = stubApi(signedIn, { api: api.handler });
		renderAt(`/projects/${obra.id}/locations/${ninth.id}`);
		await userEvent.click(
			await screen.findByRole("button", { name: "Ações da unidade 902" }),
		);
		await userEvent.click(
			screen.getByRole("menuitem", { name: "Remover unidade" }),
		);
		const undo = await screen.findByRole("button", { name: "Desfazer" });
		stub.setSession(null);
		await userEvent.click(undo);
		await screen.findByLabelText("E-mail");
		await signInAgain();

		expect(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("textbox", { name: "Adicionar unidade" }),
		).not.toBeInTheDocument();
		expect(api.created).toHaveLength(1);
	});

	test("does not reopen delivery or send it again after signing back in", async () => {
		const posts: string[] = [];
		const handler = (url: URL, init?: RequestInit) => {
			if (url.pathname === `/api/projects/${OBRA.id}/delivery`) {
				posts.push(init?.method ?? "GET");
				return json({}, 401);
			}
			if (url.pathname === `/api/projects/${OBRA.id}`) return json(OBRA);
			if (url.pathname === "/api/projects") {
				return json({
					items: [OBRA],
					total: 1,
					counts: { active: 1, delivered: 0 },
				});
			}
			return undefined;
		};
		const api = stubApi(signedIn, {
			api: combine(handler, configurationSectionsApi(OBRA.id)),
		});
		renderAt(CONFIG);
		await userEvent.click(
			await screen.findByRole("button", { name: "Entregar obra" }),
		);
		await userEvent.click(
			screen.getByRole("checkbox", {
				name: "Entendi que a obra não poderá ser reaberta.",
			}),
		);
		api.setSession(null);
		await userEvent.click(
			screen.getByRole("button", { name: "Entregar obra" }),
		);
		await screen.findByLabelText("E-mail");
		await signInAgain();
		await screen.findByRole("heading", { level: 1, name: "Casa Moinhos" });

		expect(
			screen.queryByRole("checkbox", {
				name: "Entendi que a obra não poderá ser reaberta.",
			}),
		).not.toBeInTheDocument();
		expect(posts).toEqual(["POST"]);
	});

	test("does not move a location again after signing back in", async () => {
		const ninth = floor("9º andar", ["901", "902"]);
		const towerA = tower("Torre A", [ninth]);
		const obra = { ...project(3, "manager"), name: "Casa Moinhos" };
		const api = writableApi(obra, structureOf([towerA, tower("Torre B")]), {
			move: () => json({}, 401),
		});
		const stub = stubApi(signedIn, { api: api.handler });
		renderAt(`/projects/${obra.id}/locations/${ninth.id}`);
		await userEvent.click(
			await screen.findByRole("button", { name: "Ações da unidade 902" }),
		);
		stub.setSession(null);
		await userEvent.click(
			screen.getByRole("menuitem", { name: "Mover para cima" }),
		);
		await screen.findByLabelText("E-mail");
		await signInAgain();
		await screen.findByRole("button", { name: "Ações da unidade 902" });

		expect(api.moved).toHaveLength(1);
		expect(
			screen.queryByRole("menuitem", { name: "Mover para cima" }),
		).not.toBeInTheDocument();
	});

	test("does not delete a typology again or reopen its menu after signing back in", async () => {
		const tipologia = typologyOf("Tipologia A", ["Sala"]);
		const deletes: string[] = [];
		const handler = (url: URL, init?: RequestInit) => {
			if (
				url.pathname.endsWith(`/typologies/${tipologia.id}`) &&
				init?.method === "DELETE"
			) {
				deletes.push(tipologia.id);
				return json({}, 401);
			}
			if (url.pathname === `/api/projects/${OBRA.id}`) return json(OBRA);
			if (url.pathname === "/api/projects") {
				return json({
					items: [OBRA],
					total: 1,
					counts: { active: 1, delivered: 0 },
				});
			}
			return undefined;
		};
		const api = stubApi(signedIn, {
			api: combine(
				handler,
				configurationSectionsApi(OBRA.id, undefined, {
					typologies: [tipologia],
				}),
			),
		});
		renderAt(CONFIG);
		await userEvent.click(
			await screen.findByRole("button", { name: "Ações da Tipologia A" }),
		);
		api.setSession(null);
		await userEvent.click(
			screen.getByRole("menuitem", { name: "Excluir tipologia" }),
		);
		await screen.findByLabelText("E-mail");
		await signInAgain();
		await screen.findByText("Tipologia A");

		expect(deletes).toEqual([tipologia.id]);
		expect(
			screen.queryByRole("menuitem", { name: "Excluir tipologia" }),
		).not.toBeInTheDocument();
	});

	test.each([
		["unit", "201"],
		["common area", "Hall"],
		["floor", "2º andar"],
		["tower", "Torre A"],
	])(
		"does not save a discipline box again after signing back in on the %s page",
		async (_kind, title) => {
			const second = floor("2º andar", ["201", "202"], ["Hall"]);
			const towerA = tower("Torre A", [second]);
			const structure = structureOf([towerA]);
			const obra = { ...project(3, "manager"), name: "Casa Moinhos" };
			const ids: Record<string, string> = {
				"201": second.units[0]?.id ?? "",
				Hall: second.commonAreas[0]?.id ?? "",
				"2º andar": second.id,
				"Torre A": towerA.id,
			};
			const listed = [disciplineOf("Hidráulica"), disciplineOf("Pintura")];
			const details = Object.fromEntries(
				Object.values(ids).map((id) => [id, { disciplines: listed }]),
			);
			const disciplines = disciplinesApi(obra.id, details, () => json({}, 401));
			const stub = stubApi(signedIn, {
				api: combine(
					disciplines.handler,
					(url) =>
						url.pathname === `/api/projects/${obra.id}`
							? json(obra)
							: undefined,
					structureApi(obra.id, structure, details),
				),
			});
			renderAt(`/projects/${obra.id}/locations/${ids[title]}?tab=local`);
			const pintura = await screen.findByRole("checkbox", { name: "Pintura" });
			stub.setSession(null);
			await userEvent.click(pintura);
			await screen.findByLabelText("E-mail");
			await signInAgain();

			expect(
				await screen.findByRole("checkbox", { name: "Pintura" }),
			).toBeChecked();
			expect(disciplines.writes).toHaveLength(1);
		},
	);
});
