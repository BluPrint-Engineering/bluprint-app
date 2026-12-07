import {
	NO_UNITS_LEFT,
	PROJECT_DELIVERED,
	RESERVATION_BELOW_USED,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import {
	ATLANTICA,
	editBoth,
	field,
	figure,
	JARDINS,
	openUnits,
	RESERVATIONS,
	ready,
	SAVE_FAILED,
	type,
} from "@/test/unitsScreen";

describe("units screen", () => {
	afterEach(resetStubsAndToasts);

	describe("on the desktop", () => {
		test("blocks the inputs and Descartar while it saves (RS5)", async () => {
			openUnits({ save: () => new Promise(() => {}) });
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			expect(
				await screen.findByRole("button", { name: /Salvando…/ }),
			).toBeDisabled();
			expect(screen.getByRole("button", { name: "Descartar" })).toBeDisabled();
			expect(field("Residencial Jardins")).toBeDisabled();
		});

		test("saves only the changed rows in one request and settles on the saved values (RS6)", async () => {
			const { sent } = openUnits();
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			await waitFor(() => {
				expect(
					screen.queryByText(/reservas alteradas/),
				).not.toBeInTheDocument();
			});
			expect(sent).toEqual([
				{
					items: [
						{ projectId: JARDINS, reserved: 300 },
						{ projectId: ATLANTICA, reserved: 650 },
					],
				},
			]);
			expect(await screen.findByText("Reservas salvas.")).toBeInTheDocument();
			expect(field("Residencial Jardins")).toHaveValue("300");
			expect(screen.queryByText(/Antes:/)).not.toBeInTheDocument();
			expect(within(figure("Reservadas")).getByText("1.750")).toBeVisible();
			expect(within(figure("Livres")).getByText("250")).toBeVisible();
		});

		test("refreshes the project list and the free units after saving", async () => {
			const { fetchMock, queryClient, router } = openUnits();
			await ready();
			await router.navigate({ to: "/projects" });
			await screen.findByRole("heading", { level: 1, name: "Obras" });
			await router.navigate({ to: "/units" });
			await editBoth();
			const before = fetchMock.mock.calls.length;

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
			await screen.findByText("Reservas salvas.");

			await waitFor(() => {
				const paths = fetchMock.mock.calls
					.slice(before)
					.map(
						([input]) => new URL(String(input), "http://localhost").pathname,
					);
				expect(paths).toContain("/api/organization/units");
			});
			const projectLists = queryClient
				.getQueryCache()
				.findAll({ queryKey: ["projects"] });
			expect(projectLists).not.toHaveLength(0);
			expect(
				projectLists
					.filter((list) => !list.state.isInvalidated)
					.map((list) => list.queryKey),
			).toEqual([]);
		});

		test("keeps the values and offers Salvar again when saving fails (RS7)", async () => {
			openUnits({ save: () => json({ status: 500, code: "INTERNAL" }, 500) });
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument();
			expect(field("Residencial Jardins")).toHaveValue("300");
			expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
			expect(screen.getByText("2 reservas alteradas")).toBeInTheDocument();
		});

		test("clears the failure once a value changes", async () => {
			openUnits({ save: () => json({ status: 500, code: "INTERNAL" }, 500) });
			await editBoth();
			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
			await screen.findByText(SAVE_FAILED);

			await type("Torre Atlântica", "640");

			expect(screen.queryByText(SAVE_FAILED)).not.toBeInTheDocument();
		});

		test("shows the server's used units on a row it refuses, and keeps the draft", async () => {
			let atlanticaUsed = 482;
			openUnits({
				reservations: () =>
					json({
						...RESERVATIONS,
						items: RESERVATIONS.items.map((row) =>
							row.projectId === ATLANTICA
								? { ...row, used: atlanticaUsed }
								: row,
						),
					}),
				save: () => {
					atlanticaUsed = 700;
					return problem(409, RESERVATION_BELOW_USED, {
						items: [{ projectId: ATLANTICA, used: 700 }],
					});
				},
			});
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			expect(
				await screen.findByText(
					"A obra já usa 700 unidades. A reserva não pode ficar abaixo disso.",
				),
			).toBeInTheDocument();
			expect(field("Torre Atlântica")).toHaveValue("650");
			expect(field("Residencial Jardins")).toHaveValue("300");
			expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
		});

		test("tells how far over the free units the server found the request, and keeps the draft", async () => {
			openUnits({
				save: () =>
					problem(409, NO_UNITS_LEFT, { requested: 150, available: 110 }),
			});
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			expect(
				await screen.findByText(
					"As reservas passam das unidades contratadas em 40. Baixe alguma reserva ou fale com a BluPrint.",
				),
			).toBeInTheDocument();
			expect(field("Torre Atlântica")).toHaveValue("650");
		});

		test("reloads the rows when the free units ran out meanwhile, showing what took them and blocking saving", async () => {
			let createdMeanwhile = false;
			openUnits({
				reservations: () =>
					json(
						createdMeanwhile
							? {
									...RESERVATIONS,
									items: [
										...RESERVATIONS.items,
										{
											projectId: "0190a000-0000-7000-8000-00000000000e",
											name: "Vila Nova",
											reserved: 290,
											used: 0,
										},
									],
								}
							: RESERVATIONS,
					),
				save: () => {
					createdMeanwhile = true;
					return problem(409, NO_UNITS_LEFT, { requested: 50, available: 10 });
				},
			});
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			expect(
				await screen.findByRole("textbox", { name: "Reserva de Vila Nova" }),
			).toBeInTheDocument();
			expect(within(figure("Livres")).getByText("−40")).toHaveClass(
				"text-destructive",
			);
			expect(field("Torre Atlântica")).toHaveValue("650");

			await type("Residencial Primavera", "40");

			expect(within(figure("Livres")).getByText("−30")).toBeVisible();
			expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
		});

		test("reloads the rows when a project was delivered meanwhile, naming it and keeping the other drafts", async () => {
			let delivered = false;
			openUnits({
				reservations: () =>
					json(
						delivered
							? {
									items: RESERVATIONS.items.filter(
										({ projectId }) => projectId !== ATLANTICA,
									),
									delivered: { projects: 3, used: 950 },
								}
							: RESERVATIONS,
					),
				save: () => {
					delivered = true;
					return problem(409, PROJECT_DELIVERED, { projectId: ATLANTICA });
				},
			});
			await editBoth();

			await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

			expect(
				await screen.findByText(/A obra “Torre Atlântica” foi entregue/),
			).toBeInTheDocument();
			await waitFor(() => {
				expect(
					screen.queryByRole("textbox", { name: "Reserva de Torre Atlântica" }),
				).not.toBeInTheDocument();
			});
			expect(field("Residencial Jardins")).toHaveValue("300");
			expect(
				screen.getByText("3 obras entregues usaram 950 unidades."),
			).toBeInTheDocument();
			expect(screen.getByText("1 reserva alterada")).toBeInTheDocument();
		});
	});
});
