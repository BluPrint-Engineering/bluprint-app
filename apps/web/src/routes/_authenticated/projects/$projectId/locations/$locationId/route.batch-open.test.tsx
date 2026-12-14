import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import {
	applyButton,
	box,
	checkedNames,
	detailOf,
	inside,
	mode,
	open,
	openFromCard,
	resetBatchState,
	select,
	serverFor,
	toggle,
} from "@/test/locationBatch";

afterEach(resetBatchState);

describe("how the batch opens", () => {
	test("from a unit, opens on Locais at its floor with it marked and the boxes as its list", async () => {
		const server = serverFor();
		await open(server, server.unit201.id, "201");

		await openFromCard();

		expect(mode("Locais")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
		expect(
			inside().queryByRole("combobox", { name: "Torre" }),
		).not.toBeInTheDocument();
		expect(checkedNames()).toEqual(["201", "Hidráulica", "Elétrica", "Gesso"]);
		expect(inside().getAllByRole("checkbox")).toHaveLength(4 + 4);
		expect(inside().queryByRole("checkbox", { name: "Geral" })).toBeNull();
		expect(inside().getByText("Marque os locais deste andar.")).toBeVisible();
		await userEvent.click(
			inside().getByRole("button", { name: "Ajuda: Disciplinas em lote" }),
		);
		expect(
			inside().getByText(/Geral vale em todo local e não entra na lista\./),
		).toBeVisible();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");
		expect(applyButton()).toBeDisabled();
	});

	test("from a common area of a floor, opens on Locais with it marked", async () => {
		const server = serverFor();
		await open(server, server.hall.id, "Hall");

		await openFromCard();

		expect(mode("Locais")).toBeChecked();
		expect(checkedNames()).toEqual([
			"Hall",
			"Hidráulica",
			"Elétrica",
			"Pintura",
		]);
	});

	test("from a floor, opens on Um andar at that floor with each box as its units and common areas have it", async () => {
		const server = serverFor();
		await open(server, server.second.id, "2º andar");

		await openFromCard();

		expect(mode("Um andar")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
		expect(checkedNames()).toEqual(["Hidráulica", "Elétrica"]);
		expect(box("Pintura")).toBePartiallyChecked();
		expect(detailOf("Pintura")).toBe("Ligada em 3 de 4 locais.");
		expect(box("Gesso")).toBePartiallyChecked();
		expect(detailOf("Gesso")).toBe("Ligada em 1 de 4 locais.");
		expect(
			inside().queryByText(/O lote muda as unidades e áreas comuns dali/),
		).not.toBeInTheDocument();
		await userEvent.click(
			inside().getByRole("button", { name: "Ajuda: Disciplinas em lote" }),
		);
		expect(
			inside().getByText(
				"As outras disciplinas ficam como estão em cada local. O lote muda as unidades e áreas comuns dali, e não a lista do próprio andar ou torre. Geral vale em todo local e não entra na lista.",
			),
		).toBeVisible();
		expect(applyButton()).toHaveTextContent("Aplicar a 4 locais");
	});

	test("from a tower, opens on Uma torre with the count of every floor and the tower's own areas", async () => {
		const server = serverFor();
		await open(server, server.towerA.id, "Torre A");

		await openFromCard();

		expect(mode("Uma torre")).toBeChecked();
		expect(checkedNames()).toEqual(["Hidráulica", "Elétrica"]);
		expect(detailOf("Pintura")).toBe("Ligada em 5 de 6 locais.");
		expect(applyButton()).toHaveTextContent("Aplicar a 6 locais");
	});

	test("from the project's Garagem, opens on Locais with the Garagem · este local row marked and unmarkable", async () => {
		const server = serverFor();
		await open(server, server.garagem.id, "Garagem");

		await openFromCard();

		expect(mode("Locais")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
		const first = inside().getAllByRole("checkbox")[0];
		expect(first).toBe(box("Garagem · este local"));
		expect(first).toBeChecked();
		expect(box("201")).not.toBeChecked();
		expect(applyButton()).toHaveTextContent("Aplicar a 1 local");

		await toggle("Garagem · este local");

		expect(applyButton()).toHaveTextContent(/^Aplicar$/);
		expect(applyButton()).toBeDisabled();
	});

	test("from a common area of a tower, shows its own row above the floor it opens on", async () => {
		const server = serverFor();
		await open(server, server.salao.id, "Salão");

		await openFromCard();

		expect(box("Salão · este local")).toBeChecked();
		expect(select("Andar")).toHaveValue(server.second.id);
	});
});
