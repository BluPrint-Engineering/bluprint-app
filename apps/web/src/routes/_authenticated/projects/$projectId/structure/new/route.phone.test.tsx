import { screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json } from "@/test/renderApp";
import {
	addFloorArea,
	balance,
	checkHall,
	chooseFinals,
	createButton,
	describeTower,
	finalsButton,
	floorAreaRow,
	OBRA,
	open,
	ruleGroup,
	toStepOnPhone,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("on the phone", () => {
		test("shows one step at a time with a bar to continue (W1, W2, W4)", async () => {
			setViewport("phone");
			const { handler } = wizardApi({ units: balance(150) });
			open(handler);

			expect(await screen.findByText("Passo 1 de 5")).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "Torres e andares" }),
			).toBeInTheDocument();
			expect(
				screen.queryByRole("heading", { level: 2, name: "Áreas comuns" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Voltar" }),
			).not.toBeInTheDocument();
			await describeTower("3", "01, 04");
			await checkHall();

			await user.click(
				screen.getByRole("button", { name: "Continuar · Áreas comuns" }),
			);

			expect(screen.getByText("Passo 2 de 5")).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "Áreas comuns" }),
			).toBeInTheDocument();
			expect(
				screen.getByRole("button", { name: "Voltar" }),
			).toBeInTheDocument();

			await user.click(
				screen.getByRole("button", { name: "Continuar · Tipologias" }),
			);

			expect(screen.getByText("Passo 3 de 5")).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "Tipologias" }),
			).toBeInTheDocument();

			await user.click(
				screen.getByRole("button", { name: "Continuar · Disciplinas" }),
			);
			expect(screen.getByText("Passo 4 de 5")).toBeInTheDocument();
			await user.click(
				screen.getByRole("button", { name: "Continuar · Prévia" }),
			);

			expect(screen.getByText("Passo 5 de 5")).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "Prévia" }),
			).toBeInTheDocument();
			expect(
				screen.getByText("1 torre · 4 andares · 12 unidades"),
			).toBeInTheDocument();
			expect(
				await screen.findByText(
					"Esta estrutura usa 16 de 150 reservadas. Depois de criar, sobram 134.",
				),
			).toBeInTheDocument();
			expect(screen.getByText("Torre única")).toBeInTheDocument();
			expect(await createButton()).toBeEnabled();
			expect(
				screen.queryByRole("button", { name: /Continuar/ }),
			).not.toBeInTheDocument();

			await user.click(screen.getByRole("button", { name: "Voltar" }));
			expect(screen.getByText("Passo 4 de 5")).toBeInTheDocument();
		});

		test("stays on the first step, shows the messages and focuses the first wrong field (W5)", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			open(handler);
			await describeTower("", "01, 04");
			await user.click(
				await screen.findByRole("button", { name: "Continuar · Áreas comuns" }),
			);

			expect(await screen.findByText("Passo 1 de 5")).toBeInTheDocument();
			expect(screen.getByText("Informe o último andar.")).toBeInTheDocument();
			await waitFor(() => {
				expect(
					screen.getByRole("textbox", { name: "Último andar" }),
				).toHaveFocus();
			});
		});

		test("goes to the common areas step and focuses a one-floor area left outside the tower (W5)", async () => {
			setViewport("phone");
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("20", "01, 04");
			await toStepOnPhone("Áreas comuns");
			await addFloorArea("Terraço", "20");
			await user.click(screen.getByRole("button", { name: "Voltar" }));
			await typeInto("Último andar", "15");

			await user.click(
				screen.getByRole("button", { name: "Continuar · Áreas comuns" }),
			);

			expect(await screen.findByText("Passo 2 de 5")).toBeInTheDocument();
			const row = floorAreaRow("Terraço");
			expect(row).toHaveAccessibleDescription(
				"O andar precisa estar entre o 1º e o 15º.",
			);
			await waitFor(() => expect(row).toHaveFocus());
			expect(sent).toHaveLength(0);
		});

		test("puts the over-reservation alert beside the disabled button in the bar (W10)", async () => {
			setViewport("phone");
			const { handler } = wizardApi({
				summary: { ...OBRA, role: "assistant" },
				units: balance(6),
			});
			open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Prévia");

			const button = await createButton();
			expect(button).toBeDisabled();
			const alert = await screen.findByRole("alert");
			expect(alert).toHaveTextContent("Faltam 7 unidades na reserva");
			expect(alert).toHaveTextContent(
				"Esta estrutura usa 13 e a obra ainda tem 6. Peça mais ao admin da construtora.",
			);
			expect(button).toHaveAccessibleDescription(
				/Faltam 7 unidades na reserva Esta estrutura usa\s13 e a obra ainda tem\s6\./,
			);
			expect(
				within(alert.parentElement as HTMLElement).getByRole("button", {
					name: "Criar estrutura",
				}),
			).toBe(button);
			expect(
				screen.getByText("Esta estrutura usa 13 de 150 reservadas."),
			).toBeInTheDocument();
		});

		test("creates from the preview and opens the project with the toast (W10)", async () => {
			setViewport("phone");
			const { handler, sent } = wizardApi();
			const { router } = open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Prévia");
			await user.click(await createButton());

			await waitFor(() => {
				expect(router.state.location.pathname).toBe(`/projects/${OBRA.id}`);
			});
			expect(sent).toHaveLength(1);
			expect(
				await screen.findByText("Estrutura criada: 1 torre e 12 unidades."),
			).toBeInTheDocument();
		});

		test("keeps the draft and the step after a failure (W7)", async () => {
			setViewport("phone");
			const { handler } = wizardApi({ create: () => json({}, 500) });
			open(handler);
			await describeTower("3", "01, 04");
			await toStepOnPhone("Prévia");
			await user.click(await createButton());

			expect(
				await screen.findByText("Não foi possível confirmar"),
			).toBeInTheDocument();
			expect(screen.getByText("Passo 5 de 5")).toBeInTheDocument();
			expect(await createButton()).toBeDisabled();
		});

		test("shows each rule as a card with its own labels (W3)", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			open(handler);
			await describeTower("3", "01, 04");

			await toStepOnPhone("Tipologias");

			expect(screen.getByText("Passo 3 de 5")).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: "Tipologias" }),
			).toBeInTheDocument();
			const rule = within(ruleGroup(1));
			expect(rule.getByText("Regra 1 · Tipologia A")).toBeInTheDocument();
			expect(rule.getByText("12 unidades")).toBeInTheDocument();
			expect(rule.getByText("Tipologia")).toBeInTheDocument();
			expect(rule.getByText("Finais")).toBeInTheDocument();
			expect(rule.getByLabelText("Do andar da regra 1")).toBeInTheDocument();
			expect(rule.getByLabelText("Até o andar da regra 1")).toBeInTheDocument();
			expect(finalsButton(1)).toHaveTextContent("Todos os finais");
			expect(
				screen.getByRole("button", { name: "Continuar · Disciplinas" }),
			).toBeInTheDocument();
		});

		test("counts the units of each typology and warns of the ones without in the preview (W4)", async () => {
			setViewport("phone");
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");
			await toStepOnPhone("Tipologias");
			await chooseFinals(1, "01", "03");

			await toStepOnPhone("Prévia");

			expect(screen.getByText("Passo 5 de 5")).toBeInTheDocument();
			expect(
				screen.getByText("1 área comum · Tipologia A: 4 · Sem tipologia: 4"),
			).toBeInTheDocument();
			expect(
				screen.getByText(
					"4 unidades ficam sem tipologia. Os cômodos delas se cadastram em cada uma.",
				),
			).toBeInTheDocument();
		});

		test("goes back to the typologies step and focuses the finals of a rule without one (W5)", async () => {
			setViewport("phone");
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");
			await toStepOnPhone("Tipologias");
			await chooseFinals(1, "Todos os finais");
			await toStepOnPhone("Prévia");
			await user.click(await createButton());

			expect(await screen.findByText("Passo 3 de 5")).toBeInTheDocument();
			expect(
				screen.getByText("Escolha ao menos um final."),
			).toBeInTheDocument();
			await waitFor(() => {
				expect(finalsButton(1)).toHaveFocus();
			});
			expect(sent).toHaveLength(0);
		});
	});
});
