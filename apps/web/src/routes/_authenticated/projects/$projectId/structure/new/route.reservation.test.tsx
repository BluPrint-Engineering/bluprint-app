import { NO_UNITS_LEFT } from "@bluprint/shared";
import {
	act,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import { json } from "@/test/renderApp";
import {
	addFloorArea,
	balance,
	checkHall,
	createButton,
	describeTower,
	OBRA,
	open,
	problem,
	typeInto,
	user,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("the project's reservation", () => {
		test("tells a manager how much is missing, asks for more and disables the button (W10)", async () => {
			const { handler, sent } = wizardApi({
				summary: { ...OBRA, role: "manager" },
				units: balance(6),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await checkHall();

			const alert = await screen.findByRole("alert");
			expect(alert).toHaveTextContent("Faltam 10 unidades na reserva");
			expect(alert).toHaveTextContent(
				"Esta estrutura usa 16 e a obra ainda tem 6. Peça mais ao admin da construtora.",
			);
			expect(
				screen.getByText("Esta estrutura usa 16 de 150 reservadas."),
			).toBeInTheDocument();
			expect(
				screen.queryByText(/Depois de criar, sobra/),
			).not.toBeInTheDocument();
			const button = await createButton();
			expect(button).toBeDisabled();
			expect(button).toHaveAccessibleDescription(
				/Faltam 10 unidades na reserva Esta estrutura usa\s16 e a obra ainda tem\s6\./,
			);
			expect(
				screen.queryByRole("button", { name: "Alterar reserva" }),
			).not.toBeInTheDocument();
			await user.click(button);
			expect(sent).toHaveLength(0);
		});

		test("counts the common areas of the plan against what remains, so nothing is sent that the server refuses (M1)", async () => {
			const { handler, sent } = wizardApi({
				summary: { ...OBRA, role: "manager" },
				units: balance(10),
			});
			open(handler);
			await describeTower("3", "01, 02");
			await checkHall();
			expect(
				await screen.findByText(
					"Esta estrutura usa 10 de 150 reservadas. Depois de criar, sobram 0.",
				),
			).toBeInTheDocument();
			expect(await createButton()).toBeEnabled();

			await addFloorArea("Terraço", "3");

			const button = await createButton();
			await waitFor(() => expect(button).toBeDisabled());
			expect(
				screen.getByText("Falta 1 unidade na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(/Esta estrutura usa 11 e a obra ainda tem 10\./),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"6 unidades + 3 halls de andar + 1 hall de entrada + 1 outra área comum",
				),
			).toBeInTheDocument();
			await user.click(button);
			expect(sent).toHaveLength(0);
		});

		test("tells an assistant the reservation is over when nothing is left", async () => {
			const { handler } = wizardApi({
				summary: { ...OBRA, role: "assistant" },
				units: balance(0),
			});
			open(handler);
			await describeTower("3", "01, 04");

			expect(
				await screen.findByText("Faltam 13 unidades na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					/Esta estrutura usa 13 e a reserva da obra acabou\. Peça mais ao admin da construtora\./,
				),
			).toBeInTheDocument();
			expect(await createButton()).toBeDisabled();
		});

		test("adds up the whole structure against the reservation and what is left (W2)", async () => {
			const { handler } = wizardApi({ units: balance(400, 400) });
			open(handler);
			await describeTower("10", "01, 02", { first: "2" });
			await user.click(screen.getByRole("button", { name: "Faixa" }));
			await describeTower("17", "01", { first: "11", at: 1 });
			await checkHall();
			await user.click(
				screen.getByRole("button", { name: "Uma torre a mais" }),
			);
			await user.click(
				nth(screen.getAllByRole("button", { name: "Tirar a faixa 2" }), 1),
			);
			await typeInto("Finais", "01, 04", 2);
			for (const area of ["Garagem", "Salão de festas"]) {
				await user.type(
					screen.getByRole("textbox", { name: "Área comum da obra" }),
					`${area}{Enter}`,
				);
			}

			expect(
				await screen.findByText(
					"Esta estrutura usa 81 de 400 reservadas. Depois de criar, sobram 319.",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"61 unidades + 16 halls de andar + 2 halls de entrada + 2 outras áreas comuns",
				),
			).toBeInTheDocument();
			expect(
				screen.getByText("2 torres · 27 andares · 61 unidades"),
			).toBeInTheDocument();
		});

		test("says what is left in the singular", async () => {
			const { handler } = wizardApi({ units: balance(6) });
			open(handler);
			await describeTower("1", "01, 04");

			expect(
				await screen.findByText(
					"Esta estrutura usa 5 de 150 reservadas. Depois de criar, sobra 1.",
				),
			).toBeInTheDocument();
		});

		test("waits for complete ranges before counting the reservation", async () => {
			const { handler } = wizardApi({ units: balance(30) });
			open(handler);
			await describeTower("10", "01, 02", { first: "2" });
			await user.click(screen.getByRole("button", { name: "Faixa" }));
			await typeInto("Último andar", "17", 1);

			expect(
				await screen.findByText(
					"Complete as faixas para ver quanto da reserva esta estrutura usa.",
				),
			).toBeInTheDocument();
			expect(screen.queryByRole("alert")).not.toBeInTheDocument();
			expect(await createButton()).toBeEnabled();
		});

		test("offers the admin Alterar reserva over the wizard, keeps the draft and recomputes once saved (W10b)", async () => {
			const { handler, unitsReads } = wizardApi({
				summary: { ...OBRA, units: { reserved: 150, used: 144 } },
				units: balance(6),
			});
			const { router } = open(handler);
			await describeTower("3", "01, 04");

			expect(
				await screen.findByText("Faltam 7 unidades na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(/Esta estrutura usa 13 e a obra ainda tem 6\./),
			).toBeInTheDocument();
			expect(screen.queryByText(/Peça mais ao admin/)).not.toBeInTheDocument();
			expect(await createButton()).toBeDisabled();
			const readsBefore = unitsReads.length;
			await user.click(screen.getByRole("button", { name: "Alterar reserva" }));
			const dialog = await screen.findByRole("dialog", {
				name: "Alterar reserva",
			});
			const field = within(dialog).getByRole("textbox", {
				name: "Unidades reservadas",
			});
			await user.clear(field);
			await user.type(field, "160");
			await user.click(within(dialog).getByRole("button", { name: "Salvar" }));

			expect(
				await screen.findByText(
					"Esta estrutura usa 13 de 160 reservadas. Depois de criar, sobram 3.",
				),
			).toBeInTheDocument();
			expect(unitsReads.length).toBeGreaterThan(readsBefore);
			await waitFor(() => {
				expect(
					screen.queryByRole("dialog", { name: "Alterar reserva" }),
				).not.toBeInTheDocument();
			});
			expect(screen.queryByText(/na reserva$/)).not.toBeInTheDocument();
			expect(await createButton()).toBeEnabled();
			await waitFor(async () => {
				expect(await createButton()).toHaveFocus();
			});
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"3",
			);
			expect(router.state.location.pathname).toBe(WIZARD_PATH);
		});

		test("keeps an open Alterar reserva and its typed number across the phone breakpoint", async () => {
			const { handler } = wizardApi({
				summary: { ...OBRA, units: { reserved: 150, used: 144 } },
				units: balance(6),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(
				await screen.findByRole("button", { name: "Alterar reserva" }),
			);
			const field = within(
				await screen.findByRole("dialog", { name: "Alterar reserva" }),
			).getByRole("textbox", { name: "Unidades reservadas" });
			await user.clear(field);
			await user.type(field, "155");

			act(() => setViewport("phone"));
			expect(await screen.findByText("Passo 1 de 5")).toBeInTheDocument();
			act(() => setViewport("desktop"));

			expect(
				within(
					await screen.findByRole("dialog", { name: "Alterar reserva" }),
				).getByRole("textbox", { name: "Unidades reservadas" }),
			).toHaveValue("155");
		});

		test("enables the button again once the plan fits", async () => {
			const { handler } = wizardApi({ units: balance(6) });
			open(handler);
			await describeTower("3", "01, 04");
			expect(await createButton()).toBeDisabled();

			await typeInto("Último andar", "1");

			expect(await createButton()).toBeEnabled();
			expect(
				screen.getByText(
					"Esta estrutura usa 5 de 150 reservadas. Depois de criar, sobra 1.",
				),
			).toBeInTheDocument();
			expect(screen.queryByText(/na reserva$/)).not.toBeInTheDocument();
		});

		test("shows the server's numbers when someone spent units meanwhile and keeps the draft", async () => {
			const { handler, sent, setUnits } = wizardApi({
				create: () => {
					setUnits(balance(5));
					return problem(409, NO_UNITS_LEFT, { requested: 13, available: 5 });
				},
			});
			open(handler);
			await describeTower("3", "01, 04");
			await screen.findByText(/Esta estrutura usa 13 de 150 reservadas/);
			await user.click(await createButton());

			expect(
				await screen.findByText("Faltam 8 unidades na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(/Esta estrutura usa 13 e a obra ainda tem 5\./),
			).toBeInTheDocument();
			expect(
				screen.queryByText(/Depois de criar, sobra/),
			).not.toBeInTheDocument();
			expect(await createButton()).toBeDisabled();
			expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue(
				"3",
			);
			expect(screen.queryByText(/Nada foi salvo/)).not.toBeInTheDocument();
			expect(sent).toHaveLength(1);

			await typeInto("Último andar", "1");
			await typeInto("Finais", "01");

			expect(await createButton()).toBeEnabled();
		});

		test("shows the server's numbers when the units could not be read before", async () => {
			const { handler, sent } = wizardApi({
				unitsResponse: () => json({}, 500),
				create: () =>
					problem(409, NO_UNITS_LEFT, { requested: 13, available: 5 }),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await user.click(await createButton());

			expect(
				await screen.findByText("Faltam 8 unidades na reserva"),
			).toBeInTheDocument();
			expect(
				screen.getByText(/Esta estrutura usa 13 e a obra ainda tem 5\./),
			).toBeInTheDocument();
			expect(await createButton()).toBeDisabled();
			expect(sent).toHaveLength(1);
		});

		test("checks nothing and still lets the server decide when the units cannot be read", async () => {
			const { handler, sent } = wizardApi({
				unitsResponse: () => json({}, 500),
			});
			open(handler);
			await describeTower("3", "01, 04");

			await waitFor(() => expect(sent).toHaveLength(0));
			expect(await createButton()).toBeEnabled();
			expect(screen.queryByText(/reservadas/)).not.toBeInTheDocument();
			await user.click(await createButton());
			await waitFor(() => expect(sent).toHaveLength(1));
		});

		test("blocks a plan with more than 5.000 locations", async () => {
			const { handler } = wizardApi({ units: balance(9000, 9000) });
			open(handler);
			for (const [name, value] of [
				["Primeiro andar", "1"],
				["Último andar", "200"],
				["Finais", "01, 30"],
			] as const) {
				fireEvent.change(await screen.findByRole("textbox", { name }), {
					target: { value },
				});
			}

			expect(
				await screen.findByText(
					"Esta estrutura tem 6.203 locais e o limite é 5.000 por vez. Reduza andares, unidades ou áreas comuns.",
				),
			).toBeInTheDocument();
			expect(await createButton()).toBeDisabled();
		});
	});
});
