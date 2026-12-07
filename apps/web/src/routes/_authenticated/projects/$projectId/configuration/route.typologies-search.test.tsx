import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	card,
	chooseFromMenu,
	createButton,
	group,
	openConfiguration,
	rowsOf,
	SIX,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("searching Tipologias (C5)", () => {
	test("offers the search with more than 6 tipologias and not with 6", async () => {
		const eight = typologiesApi();
		await openConfiguration(eight.handler);
		expect(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
		).toHaveAttribute("placeholder", "Buscar tipologia");
	});

	test("hides the search with 6 tipologias", async () => {
		const six = typologiesApi({ typologies: SIX });
		await openConfiguration(six.handler);

		expect(
			card().queryByRole("textbox", { name: "Buscar tipologia" }),
		).not.toBeInTheDocument();
	});

	test.each(["hall", "HALL", "háll"])(
		"finds the two halls by %s, keeps the totals and hides the ways to create",
		async (typed) => {
			const { handler } = typologiesApi();
			await openConfiguration(handler);

			await userEvent.type(
				card().getByRole("textbox", { name: "Buscar tipologia" }),
				typed,
			);

			expect(rowsOf("Áreas comuns")).toEqual(["Hall padrão", "Hall social"]);
			expect(
				group("Unidades").getByText("Nenhuma tipologia com esse nome."),
			).toBeInTheDocument();
			expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
			expect(
				group("Áreas comuns").getByText("4 tipologias"),
			).toBeInTheDocument();
			expect(
				card().queryByRole("button", { name: "Nova tipologia" }),
			).not.toBeInTheDocument();
			expect(
				card().queryByRole("button", { name: "Nova tipologia de área comum" }),
			).not.toBeInTheDocument();
		},
	);

	test("brings everything back when the search is cleared", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		const search = card().getByRole("textbox", { name: "Buscar tipologia" });
		await userEvent.type(search, "dup");
		expect(card().queryByText("Tipologia A")).not.toBeInTheDocument();

		await userEvent.click(card().getByRole("button", { name: "Limpar busca" }));

		expect(search).toHaveValue("");
		expect(search).toHaveFocus();
		expect(card().getByText("Tipologia A")).toBeInTheDocument();
		expect(createButton("Nova tipologia")).toBeInTheDocument();
	});

	test("forgets the search when the list drops to 6 and comes back empty at 7", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await userEvent.type(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
			"co",
		);
		await chooseFromMenu("Cobertura", "Excluir tipologia");
		await screen.findByText("Cobertura excluída.");
		await chooseFromMenu("Corredor", "Excluir tipologia");
		await waitFor(() =>
			expect(
				card().queryByRole("textbox", { name: "Buscar tipologia" }),
			).not.toBeInTheDocument(),
		);

		await userEvent.click(createButton("Nova tipologia"));
		const dialog = await screen.findByRole("dialog", {
			name: "Nova tipologia",
		});
		await userEvent.type(within(dialog).getByLabelText("Nome"), "Tipologia E");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Criar" }),
		);

		expect(
			await card().findByRole("textbox", { name: "Buscar tipologia" }),
		).toHaveValue("");
		expect(card().getByText("Tipologia A")).toBeInTheDocument();
		expect(card().getByText("Hall social")).toBeInTheDocument();
	});
});
