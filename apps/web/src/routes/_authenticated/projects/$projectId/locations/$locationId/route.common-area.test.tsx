import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	api,
	OBRA,
	pathOf,
	sectionOf,
	typedStructure,
	typedTower,
} from "@/test/locationPage";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { room } from "@/test/structureApi/builders";

const salao = nth(typedTower.commonAreas, 0);

describe("common area page", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows its rooms as its own when it follows no typology (U5)", async () => {
		stubApi(signedIn, {
			api: api(typedStructure, OBRA, {
				[salao.id]: { rooms: [room("Cozinha"), room("Banheiro")] },
			}),
		});

		renderAt(pathOf(salao.id, "local"));

		expect(
			await screen.findByRole("heading", { level: 1, name: "Salão de festas" }),
		).toBeInTheDocument();
		expect(
			within(sectionOf("Tipologia")).getByText("Sem tipologia"),
		).toBeInTheDocument();
		expect(
			within(sectionOf("Cômodos"))
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Cozinha", "Banheiro", "Adicionar cômodo"]);
		expect(screen.getByText("2 cômodos")).toBeInTheDocument();
		expect(screen.queryByText("Só desta área comum")).not.toBeInTheDocument();
	});

	test("offers only the add row to a common area without rooms yet", async () => {
		stubApi(signedIn, { api: api(typedStructure) });

		renderAt(pathOf(nth(typedStructure.commonAreas, 0).id, "local"));

		await screen.findByRole("heading", { level: 1 });
		expect(
			within(sectionOf("Cômodos"))
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual(["Adicionar cômodo"]);
	});

	test("says a delivered common area has no rooms", async () => {
		stubApi(signedIn, {
			api: api(typedStructure, { ...OBRA, status: "delivered" }),
		});

		renderAt(pathOf(nth(typedStructure.commonAreas, 0).id, "local"));

		expect(
			await screen.findByText("Nenhum cômodo cadastrado."),
		).toBeInTheDocument();
	});
});
