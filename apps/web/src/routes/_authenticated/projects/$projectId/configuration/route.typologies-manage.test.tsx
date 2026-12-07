import { TYPOLOGY_IN_USE, TYPOLOGY_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { problem } from "@/test/renderApp";
import {
	card,
	chooseFromMenu,
	cobertura,
	createButton,
	field,
	group,
	openConfiguration,
	tipologiaB,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("creating a tipologia", () => {
	test("Nova tipologia creates a unit tipologia with an id of the client's and opens it to fill, focus on Novo cômodo", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(createButton("Nova tipologia"));
		const dialog = within(
			screen.getByRole("dialog", { name: "Nova tipologia" }),
		);
		expect(dialog.getByText("Ex.: Tipologia D, Garden.")).toBeInTheDocument();
		expect(
			dialog.getByText("Os cômodos entram depois, no cartão da tipologia."),
		).toBeInTheDocument();
		await userEvent.type(
			dialog.getByRole("textbox", { name: "Nome" }),
			" Tipologia D {Enter}",
		);

		await waitFor(() => expect(field()).toHaveFocus());
		expect(writes).toEqual([
			{
				method: "POST",
				path: "/typologies",
				body: {
					id: expect.stringMatching(/^[0-9a-f-]{36}$/),
					name: "Tipologia D",
					locationType: "unit",
					rooms: [],
				},
			},
		]);
		expect(group("Unidades").getByText("Tipologia D")).toBeInTheDocument();
		expect(group("Unidades").getByText("5 tipologias")).toBeInTheDocument();
	});

	test("Nova tipologia de área comum creates in Áreas comuns and opens the row to edit", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(createButton("Nova tipologia de área comum"));
		const dialog = within(
			screen.getByRole("dialog", { name: "Nova tipologia de área comum" }),
		);
		expect(
			dialog.getByText("Ex.: Hall, Corredor, Garagem."),
		).toBeInTheDocument();
		await userEvent.type(
			dialog.getByRole("textbox", { name: "Nome" }),
			"Depósito",
		);
		await userEvent.click(dialog.getByRole("button", { name: "Criar" }));

		await waitFor(() => expect(field()).toHaveFocus());
		expect(nth(writes, 0).body).toMatchObject({
			name: "Depósito",
			locationType: "common_area",
		});
		expect(group("Áreas comuns").getByText("Depósito")).toBeInTheDocument();
		expect(
			within(
				group("Áreas comuns").getByText("Depósito").closest("li") ??
					document.body,
			).getByRole("combobox", { name: /^Novo cômodo da / }),
		).toBeInTheDocument();
		expect(group("Unidades").queryByText("Depósito")).not.toBeInTheDocument();
		expect(group("Áreas comuns").getByText("5 tipologias")).toBeInTheDocument();
		expect(
			screen.getByText("Nenhuma área comum usa a Depósito ainda."),
		).toBeInTheDocument();
	});

	test("asks for a name and refuses one the project has, ignoring accents, before sending", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await userEvent.click(createButton("Nova tipologia de área comum"));

		await userEvent.click(screen.getByRole("button", { name: "Criar" }));
		expect(await screen.findByText("Informe o nome.")).toBeInTheDocument();

		await userEvent.type(
			screen.getByRole("textbox", { name: "Nome" }),
			"tipologia á{Enter}",
		);
		expect(
			await screen.findByText("Esse nome já existe nesta obra."),
		).toBeInTheDocument();
		expect(writes).toEqual([]);
	});

	test("says the name is taken when the server refuses it, and keeps the dialog", async () => {
		const { handler } = typologiesApi({
			answer: () =>
				problem(409, TYPOLOGY_NAME_TAKEN, { names: ["Tipologia E"] }),
		});
		await openConfiguration(handler);
		await userEvent.click(createButton("Nova tipologia"));

		await userEvent.type(
			screen.getByRole("textbox", { name: "Nome" }),
			"Tipologia E{Enter}",
		);

		expect(
			await screen.findByText("Esse nome já existe nesta obra."),
		).toBeInTheDocument();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	test.each(["Nova tipologia", "Nova tipologia de área comum"])(
		"returns focus to %s on Cancelar and on Esc",
		async (name) => {
			const { handler } = typologiesApi();
			await openConfiguration(handler);

			await userEvent.click(createButton(name));
			await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
			await waitFor(() => expect(createButton(name)).toHaveFocus());

			await userEvent.click(createButton(name));
			await userEvent.keyboard("{Escape}");
			await waitFor(() => expect(createButton(name)).toHaveFocus());
		},
	);
});

describe("renaming a tipologia", () => {
	test("sends the trimmed name and returns focus to the menu", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Tipologia B", "Renomear");
		const dialog = within(
			screen.getByRole("dialog", { name: "Renomear a tipologia" }),
		);
		expect(
			dialog.getByText("O nome novo vale em todos os locais da tipologia."),
		).toBeInTheDocument();
		const name = dialog.getByRole("textbox", { name: "Nome" });
		expect(name).toHaveValue("Tipologia B");
		await userEvent.clear(name);
		await userEvent.type(name, "  Tipologia Z {Enter}");

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações da Tipologia Z" }),
			).toHaveFocus(),
		);
		expect(writes).toEqual([
			{
				method: "PATCH",
				path: `/typologies/${tipologiaB.id}`,
				body: { version: 1, name: "Tipologia Z" },
			},
		]);
	});

	test("refuses a name the project has, before and after sending", async () => {
		const { handler } = typologiesApi({
			answer: () =>
				problem(409, TYPOLOGY_NAME_TAKEN, { names: ["Tipologia W"] }),
		});
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Renomear");
		const name = screen.getByRole("textbox", { name: "Nome" });

		await userEvent.clear(name);
		await userEvent.type(name, "corredor{Enter}");
		expect(
			await screen.findByText("Esse nome já existe nesta obra."),
		).toBeInTheDocument();

		await userEvent.clear(name);
		await userEvent.type(name, "Tipologia W{Enter}");
		expect(
			await screen.findByText("Esse nome já existe nesta obra."),
		).toBeInTheDocument();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	test("asks for a name before sending, and returns focus to the menu on Cancelar", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Renomear");
		await userEvent.clear(screen.getByRole("textbox", { name: "Nome" }));

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
		expect(await screen.findByText("Informe o nome.")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Ações da Tipologia B" }),
			).toHaveFocus(),
		);
		expect(writes).toEqual([]);
	});
});

describe("deleting a tipologia", () => {
	test("deletes one without use at once and toasts it", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);

		await chooseFromMenu("Cobertura", "Excluir tipologia");

		expect(await screen.findByText("Cobertura excluída.")).toBeInTheDocument();
		expect(writes).toEqual([
			{ method: "DELETE", path: `/typologies/${cobertura.id}`, body: null },
		]);
		await waitFor(() =>
			expect(group("Unidades").getByText("3 tipologias")).toBeInTheDocument(),
		);
	});

	test.each([
		[
			"Cobertura",
			"Não foi possível excluir a Cobertura: unidades passaram a usá-la.",
		],
		[
			"Corredor",
			"Não foi possível excluir a Corredor: áreas comuns passaram a usá-la.",
		],
	])(
		"says locations began to use %s when the server refuses",
		async (typeName, message) => {
			const { handler } = typologiesApi({
				answer: () => problem(409, TYPOLOGY_IN_USE),
			});
			await openConfiguration(handler);

			await chooseFromMenu(typeName, "Excluir tipologia");

			expect(await screen.findByText(message)).toBeInTheDocument();
		},
	);

	test("toasts a failure and keeps the row", async () => {
		const { handler } = typologiesApi({
			answer: () => problem(500, "INTERNAL_ERROR"),
		});
		await openConfiguration(handler);

		await chooseFromMenu("Cobertura", "Excluir tipologia");

		expect(
			await screen.findByText(
				"Não foi possível excluir a Cobertura. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		expect(card().getByText("Cobertura")).toBeInTheDocument();
	});
});
