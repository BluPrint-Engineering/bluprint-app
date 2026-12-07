import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import {
	OBRA_PATH,
	obra,
	openAddMenu,
	sectionOf,
	singleTower,
	user,
} from "@/test/projectAdd";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { structureOf, tower } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

describe("a single tower (E3)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("carries the same Adicionar menu on the façade, with the wizard going straight to the tower", async () => {
		const structure = singleTower();
		stubApi(signedIn, {
			api: writableApi(obra(), structure).handler,
		});
		renderAt(OBRA_PATH);

		await openAddMenu();

		expect(
			(await screen.findAllByRole("menuitem")).map((item) => item.textContent),
		).toEqual(["Torre", "Área comum da obra", "Montar com o assistente"]);
		expect(
			screen.getByRole("menuitem", { name: "Montar com o assistente" }),
		).toHaveAttribute(
			"href",
			`/projects/${obra().id}/structure/new?tower=${structure.towers[0]?.id}`,
		);
	});

	test("offers Adicionar andares beside the menu, to the only tower", async () => {
		const structure = singleTower();
		stubApi(signedIn, {
			api: writableApi(obra(), structure).handler,
		});
		renderAt(OBRA_PATH);

		const link = await screen.findByRole("link", { name: "Adicionar andares" });

		expect(link.nextElementSibling).toBe(
			screen.getByRole("button", { name: "Adicionar" }),
		);
		expect(link).toHaveAttribute(
			"href",
			`/projects/${obra().id}/structure/new?tower=${structure.towers[0]?.id}`,
		);
	});

	test("replaces the façade by an Adicionar andares call to action when the only tower has no floors", async () => {
		const structure = structureOf([tower("Torre A")]);
		stubApi(signedIn, {
			api: writableApi(obra(), structure).handler,
		});
		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", {
				name: "A obra ainda não tem andares",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Adicione os andares e as unidades de uma vez, com a numeração pronta.",
			),
		).toBeInTheDocument();
		expect(
			screen.getAllByRole("link", { name: "Adicionar andares" }),
		).toHaveLength(1);
	});

	test("suggests Torre B for the second tower and then shows both with their cards", async () => {
		const api = writableApi(obra(), singleTower());
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);
		expect(screen.queryByText("Torre A")).not.toBeInTheDocument();
		await openAddMenu();

		await user.click(await screen.findByRole("menuitem", { name: "Torre" }));

		const field = await screen.findByRole("textbox", { name: "Nome da torre" });
		expect(field).toHaveValue("Torre B");
		await user.keyboard("{Enter}");

		expect(
			await screen.findByRole("heading", { level: 2, name: "Torres" }),
		).toBeInTheDocument();
		const cards = within(screen.getByRole("main")).getAllByRole("link", {
			name: /^Torre /,
		});
		expect(cards.map((card) => card.textContent)).toEqual([
			expect.stringContaining("Torre A"),
			expect.stringContaining("Torre B"),
		]);
		expect(nth(nth(api.created, 0).locations, 0)).toMatchObject({
			type: "tower",
			name: "Torre B",
		});
		expect(nth(nth(api.created, 0).locations, 0)).not.toHaveProperty(
			"position",
		);
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Adicionar" })).toHaveFocus(),
		);
	});

	test("returns focus to the Adicionar menu when the tower form is dismissed with Escape", async () => {
		stubApi(signedIn, {
			api: writableApi(obra(), singleTower()).handler,
		});
		renderAt(OBRA_PATH);
		await openAddMenu();
		await user.click(await screen.findByRole("menuitem", { name: "Torre" }));
		const field = await screen.findByRole("textbox", { name: "Nome da torre" });
		await waitFor(() => expect(field).toHaveFocus());

		await user.keyboard("{Escape}");

		expect(field).not.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Adicionar" })).toHaveFocus(),
		);
	});

	test("adds a common area of the obra beside the tower's own, in one list", async () => {
		const api = writableApi(obra(), singleTower());
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);

		await user.click(
			await screen.findByRole("button", { name: "Adicionar área comum" }),
		);
		await user.type(
			await screen.findByRole("textbox", { name: "Adicionar área comum" }),
			"Portaria",
		);
		await user.keyboard("{Enter}");

		const areas = within(sectionOf("Áreas comuns"));
		expect(
			await areas.findByRole("link", { name: "Portaria" }),
		).toBeInTheDocument();
		expect(areas.getAllByRole("link").map((link) => link.textContent)).toEqual([
			"Salão de festas",
			"Guarita",
			"Portaria",
		]);
		expect(nth(nth(api.created, 0).locations, 0)).toMatchObject({
			parentId: null,
			type: "common_area",
		});
	});

	test("lets the tower's common areas and the obra's be renamed in their own scope", async () => {
		stubApi(signedIn, {
			api: writableApi(obra(), singleTower()).handler,
		});
		renderAt(OBRA_PATH);

		await user.click(
			await screen.findByRole("button", {
				name: "Ações da área comum Salão de festas",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Renomear" }));
		const towerDialog = await screen.findByRole("dialog");
		expect(
			within(towerDialog).getByText("Único na torre."),
		).toBeInTheDocument();
		await user.keyboard("{Escape}");
		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});

		await user.click(
			screen.getByRole("button", { name: "Ações da área comum Guarita" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Renomear" }));
		const projectDialog = await screen.findByRole("dialog");
		expect(
			within(projectDialog).getByText("Único na obra."),
		).toBeInTheDocument();
	});

	test("shows a tower without floors with its menu, ready for the first floors", async () => {
		const bare = structureOf([tower("Torre A", [])]);
		stubApi(signedIn, { api: writableApi(obra(), bare).handler });

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", {
				name: "A obra ainda não tem andares",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Adicionar" }),
		).toBeInTheDocument();
	});
});
