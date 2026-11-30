import type { CreateStructure } from "@bluprint/shared";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import {
	chooseFinals,
	createButton,
	describeTower,
	finalsButton,
	open,
	pathFor,
	ruleGroup,
	scenario,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

const towersButton = (number: number) =>
	screen.getByRole("button", {
		name: `Torres da regra ${number}`,
		hidden: true,
	});

const towersMenu = (number: number) =>
	screen.findByRole("menu", { name: `Torres da regra ${number}` });

async function toggleTowers(number: number, ...items: string[]) {
	await user.click(towersButton(number));
	const menu = await towersMenu(number);
	for (const item of items) {
		await user.click(
			within(menu).getByRole("menuitemcheckbox", { name: item }),
		);
	}
	await user.keyboard("{Escape}");
	await waitFor(() =>
		expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
	);
}

const addTower = async () =>
	user.click(await screen.findByRole("button", { name: "Uma torre a mais" }));

const optionsOf = (name: string) =>
	within(screen.getByRole("combobox", { name }))
		.getAllByRole("option")
		.map((option) => option.textContent);

describe("structure wizard", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
		toast.dismiss();
	});

	describe("the towers of a rule (W5d)", () => {
		test("shows no towers control with a single tower", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");

			expect(await screen.findByRole("group", { name: "Regra 1" })).toBe(
				ruleGroup(1),
			);
			expect(
				screen.queryByRole("button", { name: "Torres da regra 1" }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("combobox", { name: "Torre da regra 1" }),
			).not.toBeInTheDocument();
		});

		test("starts a rule on the first tower and lists the towers with an all item and the footer", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();

			expect(towersButton(1)).toHaveTextContent("Torre A");
			expect(
				screen.queryByRole("combobox", { name: "Torre da regra 1" }),
			).not.toBeInTheDocument();

			await user.click(towersButton(1));

			const menu = await towersMenu(1);
			const items = within(menu).getAllByRole("menuitemcheckbox");
			expect(items.map((item) => item.textContent)).toEqual([
				"Todas as torres",
				"Torre A",
				"Torre B",
			]);
			expect(items.map((item) => item.getAttribute("aria-checked"))).toEqual([
				"false",
				"true",
				"false",
			]);
			expect(
				within(menu).getByText(
					"Uma torre criada depois não entra nesta regra.",
				),
			).toBeInTheDocument();
		});

		test("stays open while towers are ticked and sums the towers in the button and the count", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();
			expect(within(ruleGroup(1)).getByText("4 unidades")).toBeInTheDocument();

			await user.click(towersButton(1));
			const menu = await towersMenu(1);
			await user.click(
				within(menu).getByRole("menuitemcheckbox", { name: "Torre B" }),
			);

			expect(menu).toBeInTheDocument();
			expect(
				within(menu).getByRole("menuitemcheckbox", { name: "Torre B" }),
			).toBeChecked();
			await user.keyboard("{Escape}");
			await waitFor(() =>
				expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
			);
			expect(within(ruleGroup(1)).getByText("8 unidades")).toBeInTheDocument();
			expect(towersButton(1)).toHaveTextContent("Todas as torres");
		});

		test("gives the units of every tower a typology with all towers, and a tower created later stays without (W5d)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();

			await toggleTowers(1, "Todas as torres");

			expect(towersButton(1)).toHaveTextContent("Todas as torres");
			expect(within(ruleGroup(1)).getByText("8 unidades")).toBeInTheDocument();
			expect(
				await screen.findByText(/^2 áreas comuns · Tipologia A: 8$/),
			).toBeInTheDocument();

			await addTower();

			expect(towersButton(1)).toHaveTextContent("Torre A e Torre B");
			expect(within(ruleGroup(1)).getByText("8 unidades")).toBeInTheDocument();
			expect(
				await screen.findByText(
					/^3 áreas comuns · Tipologia A: 8 · Sem tipologia: 4$/,
				),
			).toBeInTheDocument();
		});

		test("unticks every tower from the all item", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();
			await toggleTowers(1, "Todas as torres");
			expect(towersButton(1)).toHaveTextContent("Todas as torres");

			await toggleTowers(1, "Todas as torres");

			expect(towersButton(1)).toHaveTextContent("Nenhuma torre");
		});

		test("offers the union of the finals of the ticked towers, and a final one of them lacks creates no unit there and is no error (W5d)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();
			await describeTower("2", "01, 04", { at: 1 });
			await user.tab();

			await user.click(finalsButton(1));
			let menu = await screen.findByRole("menu", {
				name: "Finais da regra 1",
			});
			expect(
				within(menu)
					.getAllByRole("menuitemcheckbox")
					.map((item) => item.textContent),
			).toEqual(["Todos os finais", "01", "02"]);
			await user.keyboard("{Escape}");

			await toggleTowers(1, "Torre B");
			await user.click(finalsButton(1));
			menu = await screen.findByRole("menu", { name: "Finais da regra 1" });
			expect(
				within(menu)
					.getAllByRole("menuitemcheckbox")
					.map((item) => item.textContent),
			).toEqual(["Todos os finais", "01", "02", "03", "04"]);
			await user.keyboard("{Escape}");
			await chooseFinals(1, "04");

			expect(finalsButton(1)).toHaveTextContent("04");
			expect(within(ruleGroup(1)).getByText("2 unidades")).toBeInTheDocument();
			expect(
				screen.queryByText("Escolha ao menos um final."),
			).not.toBeInTheDocument();
			expect(screen.queryByText("Regras em conflito")).not.toBeInTheDocument();

			await user.click(await createButton());

			await waitFor(() => expect(sent).toHaveLength(1));
			const { locations } = sent[0] as CreateStructure;
			const units = locations.filter((location) => location.type === "unit");
			expect(units).toHaveLength(12);
			expect(
				units
					.filter((unit) => unit.typologyId !== undefined)
					.map((unit) => unit.name),
			).toEqual(["104", "204"]);
		});

		test("offers the floors of both towers", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();
			await describeTower("5", "01, 02", { at: 1 });
			await user.tab();

			expect(optionsOf("Do andar da regra 1")).toEqual([
				"Primeiro",
				"1º",
				"2º",
			]);

			await toggleTowers(1, "Torre B");

			expect(optionsOf("Do andar da regra 1")).toEqual([
				"Primeiro",
				"1º",
				"2º",
				"3º",
				"4º",
				"5º",
			]);
			expect(optionsOf("Até o andar da regra 1")).toEqual([
				"Último",
				"1º",
				"2º",
				"3º",
				"4º",
				"5º",
			]);
		});

		test("drops the finals and floors that only an unticked tower had", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("5", "01, 04");
			await addTower();
			await describeTower("2", "01, 02", { at: 1 });
			await user.tab();
			await toggleTowers(1, "Torre B");
			await chooseFinals(1, "03", "04");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"4º",
			);

			await toggleTowers(1, "Torre A");

			expect(towersButton(1)).toHaveTextContent("Torre B");
			expect(finalsButton(1)).toHaveTextContent("Nenhum final");
			expect(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
			).toHaveDisplayValue("Primeiro");
		});

		test("keeps the finals and floor of a rule switched to another tower by unticking first", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("5", "01, 04");
			await addTower();
			await chooseFinals(1, "03", "04");
			await user.selectOptions(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
				"4º",
			);

			await toggleTowers(1, "Torre A");
			await toggleTowers(1, "Torre B");

			expect(towersButton(1)).toHaveTextContent("Torre B");
			expect(finalsButton(1)).toHaveTextContent("03 e 04");
			expect(
				screen.getByRole("combobox", { name: "Do andar da regra 1" }),
			).toHaveDisplayValue("4º");
		});

		test("shows no towers, the error and blocks creating when the last tower is unticked (W5d)", async () => {
			const { handler, sent } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();

			await toggleTowers(1, "Torre A");

			expect(towersButton(1)).toHaveTextContent("Nenhuma torre");
			expect(
				within(ruleGroup(1)).getByText("Escolha ao menos uma torre."),
			).toBeInTheDocument();
			expect(within(ruleGroup(1)).getByText("0 unidades")).toBeInTheDocument();

			await user.click(await createButton());

			await waitFor(() => expect(towersButton(1)).toHaveFocus());
			expect(sent).toHaveLength(0);

			await toggleTowers(1, "Torre B");

			expect(towersButton(1)).toHaveTextContent("Torre B");
			expect(
				screen.queryByText("Escolha ao menos uma torre."),
			).not.toBeInTheDocument();
		});

		test("takes a removed tower out of every rule (W5d)", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();
			await toggleTowers(1, "Torre B");
			await chooseFinals(1, "01");
			await user.click(screen.getByRole("button", { name: "Regra" }));
			await toggleTowers(2, "Torre A", "Torre B");
			await chooseFinals(2, "02");
			expect(towersButton(1)).toHaveTextContent("Todas as torres");
			expect(towersButton(2)).toHaveTextContent("Torre B");
			expect(within(ruleGroup(1)).getByText("4 unidades")).toBeInTheDocument();
			expect(within(ruleGroup(2)).getByText("2 unidades")).toBeInTheDocument();

			await user.click(
				screen.getByRole("button", { name: "Uma torre a menos" }),
			);

			expect(within(ruleGroup(1)).getByText("2 unidades")).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: "Torres da regra 1" }),
			).not.toBeInTheDocument();
			expect(
				within(ruleGroup(2)).getByText("Escolha ao menos uma torre."),
			).toBeInTheDocument();
			expect(within(ruleGroup(2)).getByText("0 unidades")).toBeInTheDocument();
		});

		test("works from the keyboard", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("1", "01, 02");
			await addTower();

			towersButton(1).focus();
			await user.keyboard("{Enter}");
			await towersMenu(1);
			for (let presses = 0; presses < 4; presses++) {
				if (document.activeElement?.textContent === "Torre B") break;
				await user.keyboard("{ArrowDown}");
			}
			expect(document.activeElement).toHaveTextContent("Torre B");
			await user.keyboard("{ }");

			expect(screen.getByRole("menu")).toBeInTheDocument();
			expect(towersButton(1)).toHaveTextContent("Todas as torres");
			await user.keyboard("{Escape}");
			await waitFor(() => expect(towersButton(1)).toHaveFocus());
		});

		test("keeps the towers of a rule after a reload", async () => {
			const { handler } = wizardApi();
			open(handler);
			await describeTower("2", "01, 02");
			await addTower();
			await addTower();
			await toggleTowers(1, "Torre C");
			cleanup();

			open(handler);

			expect(
				await screen.findByText("Rascunho restaurado"),
			).toBeInTheDocument();
			expect(towersButton(1)).toHaveTextContent("Torre A e Torre C");
		});

		test("shows no towers control when adding floors to a tower", async () => {
			const { handler, towerB } = scenario();
			open(handler, pathFor(towerB.id));
			await screen.findByRole("heading", { level: 1 });
			await typeInto("Último andar", "11");
			await typeInto("Finais", "01, 02");

			expect(ruleGroup(1)).toBeInTheDocument();
			expect(
				screen.queryByRole("button", { name: /^Torres da regra/ }),
			).not.toBeInTheDocument();
			expect(
				screen.queryByRole("combobox", { name: /^Torre da regra/ }),
			).not.toBeInTheDocument();
			expect(nth(screen.getAllByRole("group", { name: /^Regra/ }), 0)).toBe(
				ruleGroup(1),
			);
		});
	});
});
