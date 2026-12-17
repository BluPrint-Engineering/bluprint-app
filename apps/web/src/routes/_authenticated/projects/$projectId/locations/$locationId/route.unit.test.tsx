import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	api,
	LOCKED,
	OBRA,
	pathOf,
	sectionOf,
	typed,
	typedStructure,
} from "@/test/locationPage";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { droppedRoom, room } from "@/test/structureApi/builders";

const unit501 = nth(typed.units, 0);

const unit502 = nth(typed.units, 1);

const unit503 = nth(typed.units, 2);

const unit504 = nth(typed.units, 3);

const typeARooms = [
	room("Sala", { fromType: true }),
	room("Copa", { fromType: true, renamed: true }),
	room("Home office"),
];

describe("unit page", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows a unit on its typology with no changes (U1)", async () => {
		stubApi(signedIn, {
			api: api(typedStructure, OBRA, {
				[unit503.id]: {
					rooms: [
						room("Sala", { fromType: true }),
						room("Cozinha", { fromType: true }),
					],
				},
			}),
		});

		renderAt(pathOf(unit503.id, "local"));

		expect(
			await screen.findByRole("heading", { level: 1, name: "503" }),
		).toBeInTheDocument();
		const typology = sectionOf("Tipologia");
		expect(typology).toHaveTextContent("Tipologia A");
		expect(typology).toHaveTextContent("Os cômodos seguem esta tipologia.");
		await userEvent.click(
			within(typology).getByRole("button", { name: "Ajuda: Tipologia" }),
		);
		expect(typology).toHaveTextContent(
			"O que foi mudado só nesta unidade continua assim quando a tipologia muda.",
		);
		expect(within(typology).queryByText(/alteraç/)).not.toBeInTheDocument();
		expect(
			within(sectionOf("Cômodos"))
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Sala", "Cozinha", "Adicionar cômodo"]);
		expect(screen.getByText("2 cômodos")).toBeInTheDocument();
		expect(screen.queryByText("Só desta unidade")).not.toBeInTheDocument();
		expect(screen.queryByText("Tirados desta unidade")).not.toBeInTheDocument();
	});

	test("shows the changes of a unit: its own rooms, the ones taken out and the count (U2)", async () => {
		stubApi(signedIn, {
			api: api(typedStructure, OBRA, {
				[unit501.id]: {
					rooms: typeARooms,
					droppedRooms: [droppedRoom("Sacada")],
				},
			}),
		});

		renderAt(pathOf(unit501.id, "local"));

		await screen.findByRole("heading", { level: 1, name: "501" });
		expect(
			within(sectionOf("Tipologia")).getByText("2 alterações"),
		).toBeInTheDocument();
		const rooms = within(screen.getByRole("list", { name: "Cômodos" }));
		expect(
			rooms.getAllByRole("listitem").map((item) => item.textContent),
		).toEqual([
			"Sala",
			"Copa",
			"Home officeSó desta unidade",
			"Adicionar cômodo",
		]);
		expect(screen.getByText("3 cômodos")).toBeInTheDocument();
		const dropped = within(
			screen.getByRole("list", { name: "Tirados desta unidade" }),
		);
		expect(
			dropped.getAllByRole("listitem").map((item) => item.textContent),
		).toEqual(["SacadaDa tipologia Tipologia ADevolver"]);
	});

	test("says the rooms of a unit without a typology are only its own, with no badge on them", async () => {
		stubApi(signedIn, {
			api: api(typedStructure, OBRA, {
				[unit504.id]: { rooms: [room("Quarto"), room("Banheiro")] },
			}),
		});

		renderAt(pathOf(unit504.id, "local"));

		await screen.findByRole("heading", { level: 1, name: "504" });
		const typology = sectionOf("Tipologia");
		expect(typology).toHaveTextContent("Sem tipologia");
		expect(typology).toHaveTextContent("Os cômodos desta unidade são só dela.");
		expect(screen.queryByText("Só desta unidade")).not.toBeInTheDocument();
		expect(
			within(sectionOf("Cômodos"))
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Quarto", "Banheiro", "Adicionar cômodo"]);
	});

	test("offers only the add row to a unit without rooms yet", async () => {
		stubApi(signedIn, { api: api(typedStructure) });

		renderAt(pathOf(unit504.id, "local"));

		await screen.findByRole("heading", { level: 1, name: "504" });
		expect(
			within(sectionOf("Cômodos"))
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Adicionar cômodo"]);
		expect(screen.getByText("0 cômodos")).toBeInTheDocument();
	});

	test("says a delivered unit has no rooms", async () => {
		stubApi(signedIn, {
			api: api(typedStructure, { ...OBRA, status: "delivered" }),
		});

		renderAt(pathOf(unit504.id, "local"));

		expect(
			await screen.findByText("Nenhum cômodo cadastrado."),
		).toBeInTheDocument();
	});

	test("offers no button or menu, and shows the lock line on a delivered project", async () => {
		stubApi(signedIn, {
			api: api(
				typedStructure,
				{ ...OBRA, status: "delivered" },
				{
					[unit502.id]: { rooms: typeARooms },
				},
			),
		});

		renderAt(pathOf(unit502.id, "local"));

		expect(await screen.findByText(LOCKED)).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("button", {
				name: (name) => !name.startsWith("Ajuda"),
			}),
		).not.toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("link"),
		).not.toBeInTheDocument();
	});
});
