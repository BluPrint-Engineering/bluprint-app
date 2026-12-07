import { TYPOLOGY_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { problem } from "@/test/renderApp";
import {
	chooseFromMenu,
	openConfiguration,
	tipologiaB,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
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
