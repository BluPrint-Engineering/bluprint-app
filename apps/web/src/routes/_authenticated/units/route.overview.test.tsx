import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { json } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	field,
	figure,
	openUnits,
	RESERVATIONS,
	ready,
} from "@/test/unitsScreen";

describe("units screen", () => {
	afterEach(resetStubsAndToasts);

	describe("on the desktop", () => {
		test("shows the figures, one row per project in progress and what the delivered ones used (RS1)", async () => {
			openUnits();
			await ready();

			expect(
				screen.getByRole("heading", { level: 1, name: "Unidades" }),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"A reserva de cada obra sai das unidades contratadas. O que sobra fica livre.",
				),
			).toBeInTheDocument();
			expect(within(figure("Contratadas")).getByText("2.000")).toBeVisible();
			expect(within(figure("Reservadas")).getByText("1.700")).toBeVisible();
			expect(within(figure("Livres")).getByText("300")).toBeVisible();
			const rows = within(
				screen.getByRole("table", { name: "Reservas das obras" }),
			).getAllByRole("row");
			expect(rows).toHaveLength(5);
			const aurora = within(nth(rows, 1));
			expect(
				aurora.getByRole("rowheader", { name: "Edifício Aurora" }),
			).toBeInTheDocument();
			expect(nth(aurora.getAllByRole("cell"), 0)).toHaveTextContent("180");
			expect(field("Edifício Aurora")).toHaveValue("300");
			expect(nth(aurora.getAllByRole("cell"), 2)).toHaveTextContent("120");
			expect(
				screen.getByText("2 obras entregues usaram 450 unidades."),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Salvar" }),
			).not.toBeInTheDocument();
		});

		test("links back to the project list", async () => {
			openUnits();
			await ready();

			expect(screen.getByRole("link", { name: "Obras" })).toHaveAttribute(
				"href",
				"/projects",
			);
		});

		test("says 1 obra entregue usou in the singular", async () => {
			openUnits({
				reservations: () =>
					json({ ...RESERVATIONS, delivered: { projects: 1, used: 1 } }),
			});
			await ready();

			expect(
				screen.getByText("1 obra entregue usou 1 unidade."),
			).toBeInTheDocument();
		});

		test("hides the delivered line when no project was delivered", async () => {
			openUnits({
				reservations: () =>
					json({ ...RESERVATIONS, delivered: { projects: 0, used: 0 } }),
			});
			await ready();

			expect(screen.queryByText(/entregue/)).not.toBeInTheDocument();
		});
	});
});
