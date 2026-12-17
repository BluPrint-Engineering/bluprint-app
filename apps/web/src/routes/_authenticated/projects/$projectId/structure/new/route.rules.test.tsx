import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import {
	addRule,
	addTypology,
	chooseFinals,
	chooseFloors,
	createButton,
	describeTower,
	finalsButton,
	open,
	ruleGroup,
	towersStep,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

describe("structure wizard", { timeout: 30_000 }, () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("the rules of a typology", () => {
		async function switchRuleTower(from: string, to: string) {
			await user.click(
				within(ruleGroup(1)).getByRole("button", { name: "Torres da regra 1" }),
			);
			const menu = await screen.findByRole("menu", {
				name: "Torres da regra 1",
			});
			await user.click(
				within(menu).getByRole("menuitemcheckbox", { name: to }),
			);
			await user.click(
				within(menu).getByRole("menuitemcheckbox", { name: from }),
			);
			await user.keyboard("{Escape}");
			await waitFor(() =>
				expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
			);
		}

		const optionsOf = (name: string) =>
			within(screen.getByRole("combobox", { name }))
				.getAllByRole("option")
				.map((option) => option.textContent);

		test("offers only the finals the tower has, and a final tapped with all on leaves only that one (W5)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 03");

			await user.click(finalsButton(1));

			const menu = await screen.findByRole("menu", {
				name: "Finais da regra 1",
			});
			const items = within(menu).getAllByRole("menuitemcheckbox");
			expect(items.map((item) => item.textContent)).toEqual([
				"Todos os finais",
				"01",
				"02",
				"03",
			]);
			expect(items[0]).toBeChecked();

			await user.click(nth(items, 2));

			expect(menu).toBeInTheDocument();
			const finals = finalsButton(1);
			expect(finals).toHaveTextContent("02");
			expect(finals).not.toHaveTextContent("Todos");
			expect(nth(items, 0)).not.toBeChecked();
			expect(nth(items, 2)).toBeChecked();

			await user.click(nth(items, 3));

			expect(finalsButton(1)).toHaveTextContent("02 e 03");

			await user.click(nth(items, 0));

			expect(finalsButton(1)).toHaveTextContent("Todos os finais");
			expect(nth(items, 2)).not.toBeChecked();
		});

		test("works from the keyboard", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("1", "01, 02");

			finalsButton(1).focus();
			await user.keyboard("{Enter}");
			await screen.findByRole("menu", { name: "Finais da regra 1" });
			await user.keyboard("{ArrowDown}");
			if (document.activeElement?.textContent !== "01") {
				await user.keyboard("{ArrowDown}");
			}
			expect(document.activeElement).toHaveTextContent("01");
			await user.keyboard("{ }");

			expect(finalsButton(1)).toHaveTextContent("01");
			expect(screen.getByRole("menu")).toBeInTheDocument();
		});

		test("asks to fill the ranges before offering finals", async () => {
			const { handler } = wizardApi();
			open(handler);

			await user.click(
				await screen.findByRole("button", { name: /^Finais da regra 1/ }),
			);

			const menu = await screen.findByRole("menu", {
				name: "Finais da regra 1",
			});
			expect(
				within(menu).getByText(
					"Preencha as faixas no passo 1 para escolher os finais.",
				),
			).toBeInTheDocument();
			expect(within(menu).getAllByRole("menuitemcheckbox")).toHaveLength(1);
		});

		test("offers the floors the tower has, and no end floor below the start floor", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("5", "01");

			expect(optionsOf("Do andar da regra 1")).toEqual([
				"Primeiro",
				"1º",
				"2º",
				"3º",
				"4º",
				"5º",
			]);

			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"3º",
			);

			expect(optionsOf("Até o andar da regra 1")).toEqual([
				"Último",
				"3º",
				"4º",
				"5º",
			]);

			await user.selectOptions(
				screen.getByRole("combobox", { name: "Até o andar da regra 1" }),
				"4º",
			);
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"5º",
			);

			expect(
				screen.getByRole("combobox", { name: "Até o andar da regra 1" }),
			).toHaveDisplayValue("Último");
		});

		test("shows 0 units for a final the floors of the rule do not have, and does not block (W5)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");
			await user.click(towersStep().getByRole("button", { name: "Faixa" }));
			await typeInto("Último andar", "4", 1);
			await typeInto("Finais", "01, 02", 1);

			await chooseFinals(1, "04");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"3º",
			);

			expect(within(ruleGroup(1)).getByText("0 unidades")).toBeInTheDocument();
			expect(
				screen.queryByText("Escolha ao menos um final."),
			).not.toBeInTheDocument();
			expect(screen.queryByText("Regras em conflito")).not.toBeInTheDocument();

			await user.click(await createButton());

			await waitFor(() => expect(sent).toHaveLength(1));
		});

		test("takes the finals a shortened range lost out of the rule and blocks until one is chosen (W5c)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 04");
			await chooseFinals(1, "03", "04");
			expect(finalsButton(1)).toHaveTextContent("03 e 04");

			await typeInto("Finais", "01, 02");
			expect(finalsButton(1)).toHaveTextContent("03 e 04");
			await user.tab();

			expect(finalsButton(1)).toHaveTextContent("Nenhum final");
			expect(
				within(ruleGroup(1)).getByText("Escolha ao menos um final."),
			).toBeInTheDocument();

			await user.click(await createButton());

			await waitFor(() => expect(finalsButton(1)).toHaveFocus());
			expect(sent).toHaveLength(0);

			await chooseFinals(1, "01");

			expect(
				screen.queryByText("Escolha ao menos um final."),
			).not.toBeInTheDocument();
		});

		test("keeps a rule's start floor while the last floor is typed again", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("20", "01, 02");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"15º",
			);

			await typeInto("Último andar", "25");
			await user.tab();

			expect(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
			).toHaveDisplayValue("15º");
			expect(within(ruleGroup(1)).getByText("22 unidades")).toBeInTheDocument();
		});

		test("shows a rule's start floor, not to be chosen, while the tower cannot be read", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("20", "01, 02");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"15º",
			);

			await typeInto("Último andar", "");
			await user.tab();

			const from = screen.getByRole("combobox", {
				name: "Do andar da regra 1",
			});
			expect(from).toHaveDisplayValue("15º");
			expect(within(from).getByRole("option", { name: "15º" })).toBeDisabled();
			expect(within(ruleGroup(1)).getByText("0 unidades")).toBeInTheDocument();
		});

		test("takes out of a rule the finals and floors the tower it switches to lacks", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("20", "01, 04");
			await user.click(
				await towersStep().findByRole("button", { name: "Uma torre a mais" }),
			);
			await describeTower("10", "01, 02", { at: 1 });
			await user.tab();
			await chooseFinals(1, "03", "04");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"15º",
			);
			expect(finalsButton(1)).toHaveTextContent("03 e 04");

			await switchRuleTower("Torre A", "Torre B");

			expect(finalsButton(1)).toHaveTextContent("Nenhum final");
			expect(
				within(ruleGroup(1)).getByText("Escolha ao menos um final."),
			).toBeInTheDocument();
			expect(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
			).toHaveDisplayValue("Primeiro");
			expect(optionsOf("Do andar da regra 1")).toEqual([
				"Primeiro",
				"1º",
				"2º",
				"3º",
				"4º",
				"5º",
				"6º",
				"7º",
				"8º",
				"9º",
				"10º",
			]);
		});

		test("takes a removed tower out of the rules and blocks the rule left without a tower (W5c)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await user.click(
				await towersStep().findByRole("button", { name: "Uma torre a mais" }),
			);
			await switchRuleTower("Torre A", "Torre B");
			expect(within(ruleGroup(1)).getByText("4 unidades")).toBeInTheDocument();

			await user.click(
				towersStep().getByRole("button", { name: "Uma torre a menos" }),
			);

			expect(
				within(ruleGroup(1)).getByText("Escolha ao menos uma torre."),
			).toBeInTheDocument();
			expect(within(ruleGroup(1)).getByText("0 unidades")).toBeInTheDocument();

			await user.click(await createButton());

			await waitFor(() =>
				expect(
					within(ruleGroup(1)).getByRole("button", {
						name: "Torres da regra 1",
					}),
				).toHaveFocus(),
			);
			expect(sent).toHaveLength(0);
		});

		test.each([
			["the same typology", "Tipologia A", false],
			["another typology", "Tipologia B", false],
			["another typology, the narrow rule first", "Tipologia B", true],
		])(
			"blocks creating when two rules reach one unit with %s (W5c)",
			async (_, second, narrowFirst) => {
				const { handler, sent } = wizardApi();
				open(handler);
				await describeTower("2", "01, 02");
				await addTypology();
				await addRule();
				await user.selectOptions(
					screen.getByRole("combobox", { name: "Tipologia da regra 2" }),
					second,
				);
				await chooseFinals(narrowFirst ? 1 : 2, "01");

				const alert = await screen.findByRole("alert");
				expect(
					within(alert).getByText("Regras em conflito"),
				).toBeInTheDocument();
				expect(alert).not.toHaveTextContent(/mesmas unidades/);
				expect(await createButton()).toBeDisabled();
				await user.click(await createButton());
				expect(sent).toHaveLength(0);

				await user.click(
					within(alert).getByRole("button", { name: "Ver regras" }),
				);

				expect(ruleGroup(1)).toHaveFocus();

				await user.click(
					within(ruleGroup(2)).getByRole("button", { name: "Tirar a regra 2" }),
				);

				expect(
					screen.queryByText("Regras em conflito"),
				).not.toBeInTheDocument();
				expect(await createButton()).toBeEnabled();
			},
		);

		test("leaves the units in conflict out of the counts by typology (W5c)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTypology();
			await addRule();
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Tipologia da regra 2" }),
				"Tipologia B",
			);
			await chooseFinals(2, "01");

			expect(
				await screen.findByText("1 área comum · Tipologia A: 2"),
			).toBeInTheDocument();
			expect(screen.queryByText(/ficam sem tipologia/)).not.toBeInTheDocument();
			expect(within(ruleGroup(1)).getByText("4 unidades")).toBeInTheDocument();
			expect(within(ruleGroup(2)).getByText("2 unidades")).toBeInTheDocument();
		});

		test("brings the rules back after a reload with the same finals and floors", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("4", "01, 04");
			await addTypology();
			await addRule();
			await addRule();
			await chooseFinals(1, "01", "03");
			await chooseFinals(2, "02");
			await chooseFloors(2, "2º", "3º");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Tipologia da regra 3" }),
				"Tipologia B",
			);
			await chooseFinals(3, "04");
			cleanup();

			open(handler);

			expect(
				await screen.findByText("Rascunho restaurado"),
			).toBeInTheDocument();
			expect(finalsButton(1)).toHaveTextContent("01 e 03");
			expect(finalsButton(2)).toHaveTextContent("02");
			expect(finalsButton(3)).toHaveTextContent("04");
			expect(
				screen.getByRole("combobox", { name: "Do andar da regra 2" }),
			).toHaveDisplayValue("2º");
			expect(
				screen.getByRole("combobox", { name: "Até o andar da regra 2" }),
			).toHaveDisplayValue("3º");
			expect(
				screen.getByRole("combobox", { name: "Tipologia da regra 3" }),
			).toHaveDisplayValue("Tipologia B");
		});
	});
});
