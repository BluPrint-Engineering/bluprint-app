import { TYPOLOGY_IN_USE } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { problem } from "@/test/renderApp";
import {
	card,
	chooseFromMenu,
	cobertura,
	group,
	openConfiguration,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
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
