import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	addRoom,
	card,
	chooseFromMenu,
	createButton,
	openConfiguration,
	removeButtons,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("one tipologia in edit at a time", () => {
	test("turns off Editar cômodos of the others and both ways to create, keeping Renomear and Excluir", async () => {
		const { handler, writes } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		await addRoom("Lavabo");

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Tipologia A" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Editar cômodos" }),
		).toHaveAttribute("aria-disabled", "true");
		expect(
			screen.getByRole("menuitem", { name: "Renomear" }),
		).not.toHaveAttribute("aria-disabled");
		await userEvent.keyboard("{Escape}");
		expect(createButton("Nova tipologia")).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		expect(createButton("Nova tipologia de área comum")).toHaveAttribute(
			"aria-disabled",
			"true",
		);
		await userEvent.click(createButton("Nova tipologia de área comum"));
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

		await chooseFromMenu("Cobertura", "Excluir tipologia");
		expect(await screen.findByText("Cobertura excluída.")).toBeInTheDocument();
		await chooseFromMenu("Duplex", "Renomear");
		const name = screen.getByRole("textbox", { name: "Nome" });
		await userEvent.clear(name);
		await userEvent.type(name, "Duplex Garden{Enter}");
		expect(await card().findByText("Duplex Garden")).toBeInTheDocument();

		expect(
			screen.getAllByRole("combobox", { name: /^Novo cômodo da / }),
		).toHaveLength(1);
		expect(
			removeButtons().map((button) => button.getAttribute("aria-label")),
		).toEqual(["Tirar Sala", "Tirar Quarto", "Tirar Banheiro", "Tirar Lavabo"]);
		expect(writes.map(({ method }) => method)).toEqual(["DELETE", "PATCH"]);

		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(createButton("Nova tipologia")).not.toHaveAttribute("aria-disabled");
		expect(createButton("Nova tipologia de área comum")).not.toHaveAttribute(
			"aria-disabled",
		);
		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Tipologia A" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Editar cômodos" }),
		).not.toHaveAttribute("aria-disabled");
	});

	test("keeps the tipologia in edit on screen while a search leaves it out", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		await addRoom("Lavabo");

		await userEvent.type(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
			"hall",
		);

		expect(
			screen.getByRole("button", { name: "Tirar Lavabo" }),
		).toBeInTheDocument();
		expect(card().getByText("Hall padrão")).toBeInTheDocument();
	});
});
