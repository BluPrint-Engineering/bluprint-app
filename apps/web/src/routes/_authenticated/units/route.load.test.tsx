import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { json } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	figure,
	openUnits,
	RESERVATIONS,
	ready,
	UNITS,
} from "@/test/unitsScreen";

describe("units screen", () => {
	afterEach(resetStubsAndToasts);

	describe("on the desktop", () => {
		test("holds the figures and rows as placeholders while it loads (RS8)", async () => {
			openUnits({ reservations: () => new Promise(() => {}) });

			expect(
				await screen.findByRole("heading", { level: 1, name: "Unidades" }),
			).toBeInTheDocument();
			expect(screen.getByRole("link", { name: "Obras" })).toBeInTheDocument();
			for (const label of ["Contratadas", "Reservadas", "Livres"]) {
				expect(screen.getByText(label)).toBeInTheDocument();
			}
			expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
			expect(
				document.querySelectorAll("[data-slot=skeleton]").length,
			).toBeGreaterThan(3);
		});

		test("explains a failed load and retries on demand (RS9)", async () => {
			let attempts = 0;
			openUnits({
				reservations: () =>
					++attempts <= 4
						? json({ status: 500, code: "INTERNAL" }, 500)
						: json(RESERVATIONS),
			});

			expect(
				await screen.findByText(
					"Não foi possível carregar as unidades",
					{},
					{ timeout: 5000 },
				),
			).toBeInTheDocument();
			expect(screen.getByRole("link", { name: "Obras" })).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 1, name: "Unidades" }),
			).toBeInTheDocument();

			await userEvent.click(
				screen.getByRole("button", { name: "Tentar de novo" }),
			);

			await ready();
		});

		test("explains a failed free units load the same way", async () => {
			openUnits({ units: () => json({ status: 500, code: "INTERNAL" }, 500) });

			expect(
				await screen.findByText(
					"Não foi possível carregar as unidades",
					{},
					{ timeout: 5000 },
				),
			).toBeInTheDocument();
		});

		test("says no project is in progress, with what the delivered ones used (RS10)", async () => {
			openUnits({
				reservations: () =>
					json({ items: [], delivered: { projects: 6, used: 1700 } }),
				units: () => json({ ...UNITS, reserved: 1700, free: 300 }),
			});

			expect(
				await screen.findByText("Nenhuma obra em andamento"),
			).toBeInTheDocument();
			expect(
				screen.getByText("6 obras entregues usaram 1.700 unidades."),
			).toBeInTheDocument();
			expect(within(figure("Contratadas")).getByText("2.000")).toBeVisible();
			expect(within(figure("Reservadas")).getByText("1.700")).toBeVisible();
			expect(within(figure("Livres")).getByText("300")).toBeVisible();
			expect(
				screen.queryByRole("button", { name: /Salvar|Descartar|Tentar/ }),
			).not.toBeInTheDocument();
		});

		test("leaves the text line out when no project exists at all", async () => {
			openUnits({
				reservations: () =>
					json({ items: [], delivered: { projects: 0, used: 0 } }),
			});

			expect(
				await screen.findByText("Nenhuma obra em andamento"),
			).toBeInTheDocument();
			expect(screen.queryByText(/entregue/)).not.toBeInTheDocument();
		});
	});
});
