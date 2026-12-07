import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	card,
	openConfiguration,
	roomsUnder,
	row,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("opening a tipologia's rooms (C2)", () => {
	test("opens the rooms one per row on a tap, and keeps two rows open together", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(row("Tipologia B"));
		await userEvent.click(row("Hall padrão"));

		const openRows = card().getAllByRole("button", { expanded: true });
		expect(
			openRows.map((button) => button.firstElementChild?.textContent),
		).toEqual(["Tipologia B", "Hall padrão"]);
		expect(roomsUnder("Tipologia B")).toEqual(["Sala", "Quarto", "Banheiro"]);
		expect(roomsUnder("Hall padrão")).toEqual([
			"Circulação",
			"Escada",
			"Elevadores",
		]);
		expect(screen.queryByRole("button", { name: /^Tirar / })).toBeNull();
	});

	test("says Sem cômodo for a tipologia without rooms, and closes on a second tap", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(row("Cobertura"));
		expect(card().getByText("Sem cômodo.")).toBeInTheDocument();

		await userEvent.click(
			card().getByRole("button", { name: /^Cobertura/, expanded: true }),
		);
		expect(card().queryByText("Sem cômodo.")).not.toBeInTheDocument();
	});
});
