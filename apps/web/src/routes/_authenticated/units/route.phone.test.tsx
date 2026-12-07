import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { json } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	editBoth,
	openUnits,
	ready,
	SAVE_FAILED,
	type,
} from "@/test/unitsScreen";
import { setViewport } from "@/test/viewport";

describe("units screen", () => {
	afterEach(resetStubsAndToasts);

	describe("on the phone", () => {
		test("lists a card per project with the usadas and what is left (RS1)", async () => {
			setViewport("phone");
			openUnits();

			const input = await screen.findByRole("textbox", {
				name: "Reserva de Edifício Aurora",
			});

			expect(screen.queryByRole("table")).not.toBeInTheDocument();
			const cards = within(
				screen.getByRole("list", { name: "Reservas das obras" }),
			).getAllByRole("listitem");
			expect(cards).toHaveLength(4);
			expect(cards[0]).toHaveTextContent("Edifício Aurora");
			expect(cards[0]).toHaveTextContent("Usadas180");
			expect(cards[0]).toHaveTextContent("Restam120");
			expect(input).toHaveValue("300");
			expect(
				screen.queryByRole("button", { name: "Salvar" }),
			).not.toBeInTheDocument();
		});

		test("pins a bar with the changed count, the free units and the actions once something changes (RS2)", async () => {
			setViewport("phone");
			openUnits();
			await editBoth();

			const bar = screen
				.getByRole("button", { name: "Salvar" })
				.closest(".fixed");
			if (!(bar instanceof HTMLElement)) throw new Error("No pinned bar");
			expect(bar).toHaveClass("fixed", "bottom-0");
			expect(within(bar).getByText("2 reservas alteradas")).toBeInTheDocument();
			expect(within(bar).getByText("250")).toBeInTheDocument();
			expect(screen.getAllByText("Antes: 400")).toHaveLength(1);
			expect(
				document.documentElement.style.getPropertyValue("--bottom-bar-height"),
			).toMatch(/^\d+(\.\d+)?px$/);
		});

		test("puts the row error in place of the hint, under the input (RS3)", async () => {
			setViewport("phone");
			openUnits();
			await ready();
			await type("Edifício Aurora", "150");
			await userEvent.tab();

			expect(
				await screen.findByText(
					"A obra já usa 180 unidades. A reserva não pode ficar abaixo disso.",
				),
			).toBeInTheDocument();
			expect(
				within(
					screen.getByRole("list", { name: "Reservas das obras" }),
				).queryByText("Antes: 300"),
			).not.toBeInTheDocument();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
		});

		test("shows the failure in the bar, above the buttons (RS7)", async () => {
			setViewport("phone");
			openUnits({ save: () => json({ status: 500, code: "INTERNAL" }, 500) });
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			const alert = await screen.findByText(SAVE_FAILED);
			const bar = alert.closest(".fixed");
			if (!(bar instanceof HTMLElement)) throw new Error("No pinned bar");
			for (const name of ["Descartar", "Salvar"]) {
				expect(
					alert.compareDocumentPosition(
						within(bar).getByRole("button", { name }),
					) & Node.DOCUMENT_POSITION_FOLLOWING,
				).toBeTruthy();
			}
		});

		test("saves and drops the bar (RS6)", async () => {
			setViewport("phone");
			const { sent } = openUnits();
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			await waitFor(() => {
				expect(
					screen.queryByRole("button", { name: "Salvar" }),
				).not.toBeInTheDocument();
			});
			expect(sent).toHaveLength(1);
			expect(await screen.findByText("Reservas salvas.")).toBeInTheDocument();
		});

		test("holds card placeholders while it loads (RS8)", async () => {
			setViewport("phone");
			openUnits({ reservations: () => new Promise(() => {}) });

			await screen.findByRole("heading", { level: 1, name: "Unidades" });

			expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
			expect(
				document.querySelectorAll("[data-slot=skeleton]").length,
			).toBeGreaterThan(3);
		});
	});
});
