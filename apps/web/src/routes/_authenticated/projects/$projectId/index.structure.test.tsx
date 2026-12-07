import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import {
	casaMoinhos,
	OBRA,
	OBRA_PATH,
	projectApi,
	resetGlobalsAndConnection,
} from "@/test/projectHome";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	floor,
	numberedFloors,
	structureOf,
	tower,
} from "@/test/structureApi/builders";

const LOCKED = "A obra foi entregue: a estrutura não pode mais ser alterada.";

describe("project home", () => {
	afterEach(resetGlobalsAndConnection);

	test("shows the name and status of a project without structure to the admin, without a role, and offers Montar estrutura (E1)", async () => {
		stubApi(signedIn, { api: projectApi({ ...OBRA, name: "Casa Moinhos" }) });

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", { level: 1, name: "Casa Moinhos" }),
		).toBeInTheDocument();
		expect(screen.getByText("Em andamento")).toBeInTheDocument();
		expect(screen.queryByText("Gerente de obra")).not.toBeInTheDocument();
		expect(screen.queryByText("Assistente de obra")).not.toBeInTheDocument();
		expect(
			await screen.findByRole("heading", {
				name: "A obra ainda não tem estrutura",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Monte torres, andares, unidades e áreas comuns de uma vez. Depois, tudo se ajusta na fachada.",
			),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).getByRole("link", {
				name: "Montar estrutura",
			}),
		).toHaveAttribute("href", `${OBRA_PATH}/structure/new`);
		expect(
			within(screen.getByRole("main")).queryByRole("link", {
				name: "Adicionar uma torre por vez",
			}),
		).not.toBeInTheDocument();
		expect(screen.queryByText(LOCKED)).not.toBeInTheDocument();
	});

	test.each(["manager", "assistant"] as const)(
		"offers Montar estrutura to the %s too (E1)",
		async (role) => {
			stubApi(signedIn, { api: projectApi({ ...OBRA, role }) });

			renderAt(OBRA_PATH);

			expect(
				await screen.findByRole("link", { name: "Montar estrutura" }),
			).toBeInTheDocument();
		},
	);

	test.each([
		["manager", "Gerente de obra"],
		["assistant", "Assistente de obra"],
	] as const)(
		"shows the %s's role next to the status (P1b)",
		async (role, label) => {
			stubApi(signedIn, { api: projectApi({ ...OBRA, role }) });

			renderAt(OBRA_PATH);

			expect(await screen.findByText(label)).toBeInTheDocument();
			expect(screen.getByText("Em andamento")).toBeInTheDocument();
		},
	);

	test("shows the Entregue badge, the lock line and the same empty block, without a button, on a delivered project without structure (E1)", async () => {
		stubApi(signedIn, { api: projectApi({ ...OBRA, status: "delivered" }) });

		renderAt(OBRA_PATH);

		expect(await screen.findByText("Entregue")).toBeInTheDocument();
		expect(screen.queryByText("Em andamento")).not.toBeInTheDocument();
		expect(
			await screen.findByRole("heading", {
				name: "A obra ainda não tem estrutura",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"A estrutura aparece aqui quando alguém da equipe montar a obra.",
			),
		).toBeInTheDocument();
		expect(screen.getByText(LOCKED)).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("button"),
		).not.toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("link"),
		).not.toBeInTheDocument();
	});

	test("shows a card per tower with its facts, and the project's common areas, when there are several towers (E2)", async () => {
		const structure = casaMoinhos();
		stubApi(signedIn, { api: projectApi(OBRA, structure) });

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", { level: 2, name: "Torres" }),
		).toBeInTheDocument();
		const cards = within(screen.getByRole("main")).getAllByRole("link", {
			name: /^Torre /,
		});
		expect(cards).toHaveLength(2);
		const [towerA, towerB] = cards;
		expect(towerA).toHaveTextContent("Torre A");
		expect(towerA).toHaveTextContent("Térreo, 1º ao 3º e Cobertura");
		expect(towerA).toHaveTextContent("Unidades14 · 4 por andar");
		expect(towerA).toHaveTextContent("Áreas comuns3");
		expect(towerB).toHaveTextContent("Torre B");
		expect(towerB).toHaveTextContent("1º ao 10º");
		expect(towerB).toHaveTextContent("Unidades20 · 2 por andar");
		expect(towerB).toHaveTextContent("Áreas comuns0");
		expect(
			screen.getByRole("heading", { level: 2, name: "Áreas comuns da obra" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Guarita" })).toBeInTheDocument();
		expect(screen.queryByText(LOCKED)).not.toBeInTheDocument();
	});

	test("lists the typologies each tower uses on its card, or says it has none (E2)", async () => {
		const structure = structureOf([
			tower("Torre A", [
				floor("1º andar", [
					{ name: "101", typology: "Tipologia A" },
					{ name: "102", typology: "Tipologia B" },
				]),
				floor("2º andar", [
					{ name: "201", typology: "Tipologia A" },
					{ name: "202", typology: "Tipologia B" },
				]),
				floor("Cobertura", [{ name: "1301", typology: "Cobertura" }]),
			]),
			tower("Torre B", numberedFloors(1, 2, 2)),
		]);
		stubApi(signedIn, { api: projectApi(OBRA, structure) });

		renderAt(OBRA_PATH);

		const [towerA, towerB] = await screen.findAllByRole("link", {
			name: /^Torre /,
		});
		expect(towerA).toHaveTextContent(
			"TipologiasTipologia A, Tipologia B, Cobertura",
		);
		expect(towerB).toHaveTextContent("TipologiasSem tipologia");
	});

	test("opens a tower from its card (E2)", async () => {
		const structure = casaMoinhos();
		stubApi(signedIn, { api: projectApi(OBRA, structure) });

		const { router } = renderAt(OBRA_PATH);
		await userEvent.click(
			await screen.findByRole("link", { name: /^Torre B/ }),
		);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe(
				`${OBRA_PATH}/locations/${nth(structure.towers, 1).id}`,
			);
		});
	});

	test("leaves out the tower and goes straight to the façade and the common areas when there is one tower (E3)", async () => {
		const structure = structureOf(
			[
				tower(
					"Torre A",
					[
						floor("Térreo", [], ["Hall de entrada"]),
						...numberedFloors(1, 3, 3),
					],
					["Salão de festas"],
				),
			],
			["Guarita"],
		);
		stubApi(signedIn, { api: projectApi(OBRA, structure) });

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", { level: 2, name: "Fachada" }),
		).toBeInTheDocument();
		expect(screen.queryByText("Torre A")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("heading", { name: "Torres" }),
		).not.toBeInTheDocument();
		const facade = screen.getByRole("list", { name: "Fachada" });
		const rows = within(facade).getAllByRole("listitem");
		expect(rows).toHaveLength(4);
		expect(rows[0]).toHaveTextContent("3º301302303");
		expect(rows[3]).toHaveTextContent("TérreoHall de entrada");
		const areas = screen
			.getByRole("heading", { level: 2, name: "Áreas comuns" })
			.closest("section");
		expect(areas).not.toBeNull();
		expect(
			within(areas as HTMLElement)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["Salão de festas", "Guarita"]);
	});

	test("says there are no floors yet for a single tower without any, keeping its common areas (E3)", async () => {
		const structure = structureOf([tower("Torre A", [], ["Salão de festas"])]);
		stubApi(signedIn, { api: projectApi(OBRA, structure) });

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", {
				name: "A obra ainda não tem andares",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Salão de festas" }),
		).toBeInTheDocument();
	});

	test("lists only the common areas of a project that has no tower yet", async () => {
		stubApi(signedIn, {
			api: projectApi(
				{ ...OBRA, status: "delivered" },
				structureOf([], ["Guarita"]),
			),
		});

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", { name: "Áreas comuns da obra" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("heading", { name: "Torres" }),
		).not.toBeInTheDocument();
	});

	test("keeps the cards and adds the lock line on a delivered project, with no way to change anything (E5)", async () => {
		const structure = casaMoinhos();
		stubApi(signedIn, {
			api: projectApi({ ...OBRA, status: "delivered" }, structure),
		});

		renderAt(OBRA_PATH);

		expect(await screen.findByText("Entregue")).toBeInTheDocument();
		expect(await screen.findByText(LOCKED)).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).getAllByRole("link", {
				name: /^Torre /,
			}),
		).toHaveLength(2);
		expect(
			within(screen.getByRole("main")).queryByRole("button"),
		).not.toBeInTheDocument();
	});
});
