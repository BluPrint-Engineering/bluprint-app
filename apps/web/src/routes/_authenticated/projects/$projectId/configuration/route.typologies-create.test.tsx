import { TYPOLOGY_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { problem } from "@/test/renderApp";
import {
	createButton,
	field,
	group,
	openConfiguration,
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
