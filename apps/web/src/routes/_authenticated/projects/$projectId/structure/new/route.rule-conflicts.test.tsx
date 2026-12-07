import { screen, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { withTowerCount } from "@/features/structure/StructureWizard/draft/wizardDraftEdits";
import {
	addRule,
	chooseFinals,
	createButton,
	describeTower,
	finalsButton,
	open,
	pathFor,
	ruleGroup,
	scenario,
	seedDraft,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
	toast.dismiss();
});

function seedConflict(options: { both?: boolean; reverse?: boolean } = {}) {
	seedDraft((initial) => {
		const draft = withTowerCount(initial, 2);
		const [a, b] = draft.towers;
		const [rule] = draft.rules;
		const [typology] = draft.typologies;
		if (!a || !b || !rule || !typology) throw new Error("Missing draft data");
		const rules = [
			{ ...rule, towers: [a.key, b.key] },
			{
				...rule,
				key: "rule-b",
				towers: options.both ? [a.key, b.key] : [b.key],
				typology: "type-b",
				finals: [3, 4],
			},
		];
		return {
			...draft,
			towers: [a, b].map((tower) => ({
				...tower,
				ranges: tower.ranges.map((range) => ({
					...range,
					first: "2",
					last: "2",
					finals: "01, 04",
				})),
			})),
			typologies: [
				typology,
				{ ...typology, key: "type-b", name: "Tipologia B" },
			],
			rules: options.reverse ? rules.reverse() : rules,
		};
	});
}

test("shows conflicts only in the selected tower and units from a saved draft", async () => {
	seedConflict();
	open(wizardApi().handler);
	expect(
		await screen.findByText(
			"Regra 1 (Tipologia A) e regra 2 (Tipologia B): 203 e 204, na Torre B.",
		),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(1)).getByText(
			"Os finais 03 e 04 da Torre B, no 2º andar, já têm a Tipologia B pela regra 2.",
		),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(2)).getByText(
			"Os finais 03 e 04 da Torre B, no 2º andar, já têm a Tipologia A pela regra 1.",
		),
	).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "203, regras em conflito" }),
	).toHaveClass("border-destructive");
	expect(
		screen.getByRole("button", { name: "204, regras em conflito" }),
	).toHaveClass("border-destructive");
	expect(
		screen
			.getAllByText("201")
			.every((cell) => !cell.classList.contains("border-destructive")),
	).toBe(true);
});

test("reversing rules preserves their conflict", async () => {
	seedConflict({ reverse: true });
	open(wizardApi().handler);
	expect(
		await screen.findByText(
			"Regra 1 (Tipologia B) e regra 2 (Tipologia A): 203 e 204, na Torre B.",
		),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(1)).getByText(
			"Os finais 03 e 04 da Torre B, no 2º andar, já têm a Tipologia A pela regra 2.",
		),
	).toBeInTheDocument();
});

test("lists one line per tower for the same pair", async () => {
	seedConflict({ both: true });
	open(wizardApi().handler);
	expect(
		await screen.findByText("Duas regras dão tipologia às mesmas unidades"),
	).toBeInTheDocument();
	expect(
		screen.getByText(
			"Regra 1 (Tipologia A) e regra 2 (Tipologia B): 203 e 204, na Torre A.",
		),
	).toBeInTheDocument();
	expect(
		screen.getByText(
			"Regra 1 (Tipologia A) e regra 2 (Tipologia B): 203 e 204, na Torre B.",
		),
	).toBeInTheDocument();
});

test("uses the plural title for several pairs", async () => {
	open(wizardApi().handler);
	await describeTower("5", "01");
	await addRule();
	await addRule();
	expect(
		await screen.findByText("Há regras dando tipologia às mesmas unidades"),
	).toBeInTheDocument();
	expect(
		screen.getByText(
			"Regra 1 (Tipologia A) e regra 3 (Tipologia A): 101 a 501.",
		),
	).toBeInTheDocument();
});

test("omits the tower when adding floors", async () => {
	const { handler, towerB } = scenario({ remaining: 30 });
	open(handler, pathFor(towerB.id));
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01, 04");
	await user.tab();
	await addRule();
	expect(
		await screen.findByText(
			"Regra 1 (Tipologia A) e regra 3 (Tipologia A): 1101 a 1201 e 1103 a 1203.",
		),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(3)).getByText(
			"Os finais 01 e 03, do 11º ao 12º andar, já têm a Tipologia A pela regra 1.",
		),
	).toBeInTheDocument();
});

test("shows and immediately clears conflict details", async () => {
	const { handler } = wizardApi();
	open(handler);
	await describeTower("2", "01, 02");
	await addRule();
	expect(
		await screen.findByText("Duas regras dão tipologia às mesmas unidades"),
	).toBeInTheDocument();
	expect(
		screen.getByText(
			"Regra 1 (Tipologia A) e regra 2 (Tipologia A): 101 a 201 e 102 a 202.",
		),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(1)).getByText(
			"Os finais 01 e 02, do 1º ao 2º andar, já têm a Tipologia A pela regra 2.",
		),
	).toBeInTheDocument();
	expect(finalsButton(1)).toHaveAttribute("aria-invalid", "true");
	expect(await createButton()).toBeDisabled();
	await chooseFinals(2, "02");
	await chooseFinals(1, "01");
	expect(
		screen.queryByText("Duas regras dão tipologia às mesmas unidades"),
	).not.toBeInTheDocument();
	expect(finalsButton(1)).toHaveAttribute("aria-invalid", "false");
	expect(await createButton()).toBeEnabled();
});
