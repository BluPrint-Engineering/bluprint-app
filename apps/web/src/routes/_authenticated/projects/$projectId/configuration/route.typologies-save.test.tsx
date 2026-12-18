import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { problem } from "@/test/renderApp";
import {
	addRoom,
	chooseFromMenu,
	deferred,
	field,
	openConfiguration,
	removeButtons,
	sentRooms,
	tipologiaB,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("saving a tipologia (C6, C7)", () => {
	test("locks the whole editor while saving", async () => {
		const pending = deferred();
		const { handler } = typologiesApi({ answer: () => pending.promise });
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		await addRoom("Lavabo");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		const saving = await screen.findByRole("button", { name: "Salvando…" });
		expect(saving).toBeDisabled();
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
		for (const button of removeButtons()) expect(button).toBeDisabled();
		expect(field()).toBeDisabled();
		expect(screen.getByRole("button", { name: "Adicionar" })).toBeDisabled();
		pending.resolve(
			new Response(
				JSON.stringify({ typology: tipologiaB, updatedLocationCount: 18 }),
			),
		);
		expect(
			await screen.findByText("Tipologia B salva. 18 unidades atualizadas."),
		).toBeInTheDocument();
	});

	test("keeps the whole draft on a failure and sends the same list, with the same ids, on Tentar de novo", async () => {
		const { handler, writes } = typologiesApi({
			answer: (_write, attempt) =>
				attempt === 1 ? problem(500, "INTERNAL_ERROR") : undefined,
		});
		await openConfiguration(handler);
		await chooseFromMenu("Tipologia B", "Editar cômodos");
		await userEvent.click(screen.getByRole("button", { name: "Tirar Quarto" }));
		await addRoom("Lavabo");

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		const alert = await screen.findByRole("alert");
		expect(
			within(alert).getByText("Não foi possível salvar"),
		).toBeInTheDocument();
		expect(
			within(alert).getByText(
				"A Tipologia B não mudou. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		expect(
			removeButtons().map((button) => button.getAttribute("aria-label")),
		).toEqual(["Tirar Sala", "Tirar Banheiro", "Tirar Lavabo"]);
		const lavabo = screen.getByText("Lavabo").closest("li");
		expect(
			within(lavabo ?? document.body).getByText("Novo"),
		).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();

		await userEvent.click(
			screen.getByRole("button", { name: "Tentar de novo" }),
		);

		expect(
			await screen.findByText("Tipologia B salva. 18 unidades atualizadas."),
		).toBeInTheDocument();
		expect(writes).toHaveLength(2);
		expect(nth(writes, 1)).toEqual(nth(writes, 0));
		expect(sentRooms(nth(writes, 1)).map(({ name }) => name)).toEqual([
			"Sala",
			"Banheiro",
			"Lavabo",
		]);
	});
});
