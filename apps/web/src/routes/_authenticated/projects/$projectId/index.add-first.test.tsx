import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { OBRA_PATH, obra, user } from "@/test/projectAdd";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { structureOf } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

describe("a project with no structure (E1)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("offers the wizard and, below it, one tower at a time", async () => {
		stubApi(signedIn, {
			api: writableApi(obra(), structureOf([])).handler,
		});

		renderAt(OBRA_PATH);

		const wizard = await screen.findByRole("link", {
			name: "Montar estrutura",
		});
		const oneTower = screen.getByRole("button", {
			name: "Adicionar uma torre por vez",
		});
		expect(oneTower).toBeEnabled();
		expect(
			wizard.compareDocumentPosition(oneTower) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	test("adds the first tower, named Torre A, and then shows its façade home", async () => {
		const api = writableApi(obra(), structureOf([]));
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);

		await user.click(
			await screen.findByRole("button", {
				name: "Adicionar uma torre por vez",
			}),
		);

		const field = screen.getByRole("textbox", { name: "Nome da torre" });
		expect(field).toHaveValue("Torre A");
		await waitFor(() => expect(field).toHaveFocus());
		expect(
			screen.queryByRole("button", { name: "Adicionar uma torre por vez" }),
		).not.toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Montar estrutura" }),
		).toBeInTheDocument();

		await user.keyboard("{Enter}");

		expect(
			await screen.findByRole("heading", {
				name: "A obra ainda não tem andares",
			}),
		).toBeInTheDocument();
		expect(api.created).toHaveLength(1);
		expect(nth(nth(api.created, 0).locations, 0)).toMatchObject({
			parentId: null,
			type: "tower",
			name: "Torre A",
		});
		expect(nth(nth(api.created, 0).locations, 0)).not.toHaveProperty(
			"position",
		);
		expect(screen.queryByText("Torre A")).not.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Adicionar" })).toHaveFocus(),
		);
	});

	test("goes back to the two buttons when the form is cancelled", async () => {
		const api = writableApi(obra(), structureOf([]));
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);
		await user.click(
			await screen.findByRole("button", {
				name: "Adicionar uma torre por vez",
			}),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("textbox", { name: "Nome da torre" }),
			).toHaveFocus(),
		);

		await user.keyboard("{Escape}");

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Adicionar uma torre por vez" }),
			).toHaveFocus(),
		);
		expect(api.created).toHaveLength(0);
	});

	test("has no button when nobody can edit", async () => {
		stubApi(signedIn, {
			api: writableApi(obra("manager", true), structureOf([])).handler,
		});

		renderAt(OBRA_PATH);

		expect(
			await screen.findByText(
				"A estrutura aparece aqui quando alguém da equipe montar a obra.",
			),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("button"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByRole("link", { name: "Montar estrutura" }),
		).not.toBeInTheDocument();
	});
});
