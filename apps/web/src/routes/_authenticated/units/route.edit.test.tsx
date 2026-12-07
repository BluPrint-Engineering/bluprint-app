import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { json } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	AURORA,
	editBoth,
	field,
	figure,
	openUnits,
	RESERVATIONS,
	ready,
	type,
} from "@/test/unitsScreen";

describe("units screen", () => {
	afterEach(resetStubsAndToasts);

	describe("on the desktop", () => {
		test("moves units from one project to another and shows the free ones change at once (RS2)", async () => {
			openUnits();
			await editBoth();

			expect(within(figure("Reservadas")).getByText("1.750")).toBeVisible();
			expect(
				within(figure("Reservadas")).getByText("Antes: 1.700"),
			).toBeVisible();
			expect(within(figure("Livres")).getByText("250")).toBeVisible();
			expect(within(figure("Livres")).getByText("Antes: 300")).toBeVisible();
			expect(screen.getByText("2 reservas alteradas")).toBeInTheDocument();
			expect(screen.getByText("Antes: 400")).toBeInTheDocument();
			expect(screen.getByText("Antes: 500")).toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
		});

		test("says 1 reserva alterada in the singular", async () => {
			openUnits();
			await ready();
			await type("Residencial Jardins", "399");

			expect(screen.getByText("1 reserva alterada")).toBeInTheDocument();
		});

		test("takes digits only", async () => {
			openUnits();
			await ready();
			await type("Residencial Jardins", "3a0.0");

			expect(field("Residencial Jardins")).toHaveValue("300");
		});

		test("reads a digit typed after a saved 0 as that number, and tidies the field on blur", async () => {
			openUnits({
				reservations: () =>
					json({
						...RESERVATIONS,
						items: [
							{
								projectId: AURORA,
								name: "Edifício Aurora",
								reserved: 0,
								used: 0,
							},
						],
					}),
			});
			await ready();
			await userEvent.type(field("Edifício Aurora"), "5");

			expect(within(figure("Livres")).getByText("1.545")).toBeVisible();
			expect(screen.getByText("1 reserva alterada")).toBeInTheDocument();

			await userEvent.tab();

			expect(field("Edifício Aurora")).toHaveValue("5");
		});

		test("treats leading zeros over a saved value as no change, and tidies the field on blur", async () => {
			openUnits();
			await ready();
			await type("Edifício Aurora", "0300");

			expect(screen.queryByText(/reserva alterada/)).not.toBeInTheDocument();
			expect(screen.queryByText("Antes: 300")).not.toBeInTheDocument();

			await userEvent.tab();

			expect(field("Edifício Aurora")).toHaveValue("300");
		});

		test("edits 300 to 400 by replacing the first digit", async () => {
			openUnits();
			await ready();
			await userEvent.type(field("Edifício Aurora"), "{Backspace}4", {
				initialSelectionStart: 1,
				initialSelectionEnd: 1,
			});

			expect(field("Edifício Aurora")).toHaveValue("400");
			expect(within(figure("Livres")).getByText("200")).toBeVisible();
			expect(screen.getByText("1 reserva alterada")).toBeInTheDocument();
		});

		test("drops back to saved when the typed value matches it", async () => {
			openUnits();
			await ready();
			await type("Residencial Jardins", "300");
			await type("Residencial Jardins", "400");

			expect(screen.queryByText(/reserva alterada/)).not.toBeInTheDocument();
			expect(screen.queryByText("Antes: 400")).not.toBeInTheDocument();
		});

		test("refuses a reservation below the units used once the field loses focus, and keeps the free units honest (RS3)", async () => {
			openUnits();
			await ready();
			await type("Edifício Aurora", "150");

			expect(
				screen.queryByText(/A obra já usa 180 unidades/),
			).not.toBeInTheDocument();

			await userEvent.tab();

			expect(
				await screen.findByText(
					"A obra já usa 180 unidades. A reserva não pode ficar abaixo disso.",
				),
			).toBeInTheDocument();
			expect(field("Edifício Aurora")).toBeInvalid();
			expect(screen.getByText("−30")).toHaveClass("text-destructive");
			expect(within(figure("Livres")).getByText("450")).toBeVisible();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
		});

		test("says 1 unidade when a project uses one", async () => {
			openUnits({
				reservations: () =>
					json({
						...RESERVATIONS,
						items: [
							{
								projectId: AURORA,
								name: "Edifício Aurora",
								reserved: 5,
								used: 1,
							},
						],
					}),
			});
			await ready();
			await type("Edifício Aurora", "0");
			await userEvent.tab();

			expect(
				await screen.findByText(
					"A obra já usa 1 unidade. A reserva não pode ficar abaixo disso.",
				),
			).toBeInTheDocument();
		});

		test("asks for a number when the field is emptied, and shows a dash in Restam", async () => {
			openUnits();
			await ready();
			await type("Edifício Aurora", "");
			await userEvent.tab();

			expect(
				await screen.findByText("Informe quantas unidades reservar."),
			).toBeInTheDocument();
			expect(screen.getByText("–")).toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
		});

		test("accepts 0 for a project that uses none", async () => {
			openUnits();
			await ready();
			await type("Residencial Primavera", "0");
			await userEvent.tab();

			expect(screen.queryByText(/A obra já usa/)).not.toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
		});

		test("warns at the top when the reservations pass the contracted units and blocks saving (RS4)", async () => {
			openUnits();
			await ready();
			await type("Residencial Primavera", "390");

			expect(
				screen.getByText(
					"As reservas passam das unidades contratadas em 40. Baixe alguma reserva ou fale com a BluPrint.",
				),
			).toBeInTheDocument();
			expect(within(figure("Livres")).getByText("−40")).toHaveClass(
				"text-destructive",
			);
			expect(within(figure("Reservadas")).getByText("2.040")).toBeVisible();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
		});

		test("discards every draft and error at once", async () => {
			openUnits();
			await editBoth();
			await type("Edifício Aurora", "150");
			await userEvent.tab();

			await userEvent.click(screen.getByRole("button", { name: "Descartar" }));

			expect(field("Residencial Jardins")).toHaveValue("400");
			expect(field("Edifício Aurora")).toHaveValue("300");
			expect(screen.queryByText(/reserva.? alterada/)).not.toBeInTheDocument();
			expect(screen.queryByText(/A obra já usa/)).not.toBeInTheDocument();
		});

		test("does not save on Enter", async () => {
			const { sent } = openUnits();
			await editBoth();

			await userEvent.type(field("Torre Atlântica"), "{Enter}");

			expect(sent).toHaveLength(0);
		});
	});
});
