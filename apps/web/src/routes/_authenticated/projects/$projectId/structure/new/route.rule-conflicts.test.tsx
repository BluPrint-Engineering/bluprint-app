import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { withTowerCount } from "@/features/structure/StructureWizard/draft/wizardDraftEdits";
import {
	addRule,
	balance,
	chooseFinals,
	createButton,
	describeTower,
	finalsButton,
	open,
	pathFor,
	ruleGroup,
	scenario,
	seedDraft,
	toStepOnPhone,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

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

test("shows the count of real units and a label on each card, from a saved draft", async () => {
	seedConflict();
	open(wizardApi().handler);
	expect(
		await screen.findByText("Regras 1 e 2 pegam as mesmas 2 unidades."),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(1)).getByText("Conflito com a regra 2"),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(2)).getByText("Conflito com a regra 1"),
	).toBeInTheDocument();
	expect(ruleGroup(1)).toHaveClass("ring-destructive");
	expect(finalsButton(1)).toHaveAttribute("aria-invalid", "false");
	expect(screen.queryByText(/já têm a/)).not.toBeInTheDocument();
	for (const unit of ["203", "204"]) {
		const cell = screen.getByRole("button", {
			name: `${unit}, regras em conflito`,
		});
		expect(cell).toHaveClass("border-destructive");
		expect(cell.querySelector("svg")).not.toBeNull();
	}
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
		await screen.findByText("Regras 1 e 2 pegam as mesmas 2 unidades."),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(1)).getByText("Conflito com a regra 2"),
	).toBeInTheDocument();
});

test("adds the units of both towers into the one line of the pair", async () => {
	seedConflict({ both: true });
	open(wizardApi().handler);
	expect(
		await screen.findByText("Regras 1 e 2 pegam as mesmas 4 unidades."),
	).toBeInTheDocument();
	expect(
		screen.getByText("Mude os finais ou os andares de uma delas.", {
			exact: false,
		}),
	).toBeInTheDocument();
});

test("writes one line per pair of rules and one label per card for several pairs", async () => {
	open(wizardApi().handler);
	await describeTower("5", "01");
	await addRule();
	await addRule();
	expect(
		await screen.findByText("Regras 1 e 3 pegam as mesmas 5 unidades."),
	).toBeInTheDocument();
	expect(
		screen.getByText("Regras 1 e 2 pegam as mesmas 5 unidades."),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(1)).getByText("Conflito com as regras 2 e 3"),
	).toBeInTheDocument();
});

test("counts the units of the added floors when adding floors", async () => {
	const { handler, towerB } = scenario({ remaining: 30 });
	open(handler, pathFor(towerB.id));
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01, 04");
	await user.tab();
	await addRule();
	expect(
		await screen.findByText("Regras 1 e 3 pegam as mesmas 4 unidades."),
	).toBeInTheDocument();
	expect(
		within(ruleGroup(3)).getByText("Conflito com as regras 1 e 2"),
	).toBeInTheDocument();
});

test("shows and immediately clears the conflict", async () => {
	const { handler } = wizardApi();
	open(handler);
	await describeTower("2", "01, 02");
	await addRule();
	expect(
		await screen.findByText("Regras 1 e 2 pegam as mesmas 4 unidades."),
	).toBeInTheDocument();
	expect(await createButton()).toBeDisabled();
	await chooseFinals(2, "02");
	await chooseFinals(1, "01");
	expect(screen.queryByText(/pegam as mesmas/)).not.toBeInTheDocument();
	expect(
		within(ruleGroup(1)).queryByText(/Conflito com/),
	).not.toBeInTheDocument();
	expect(await createButton()).toBeEnabled();
});

test("on the phone, Ver na prévia opens the Prévia step and focuses its title", async () => {
	setViewport("phone");
	seedConflict();
	open(wizardApi().handler);
	await toStepOnPhone("Tipologias");
	await user.click(
		await screen.findByRole("button", { name: "Ver na prévia" }),
	);
	expect(await screen.findByText("Passo 5 de 5")).toBeInTheDocument();
	await waitFor(() =>
		expect(
			screen.getByRole("heading", { level: 2, name: "Prévia" }),
		).toHaveFocus(),
	);
});

test("on the desktop, Ver na prévia focuses the title of the preview", async () => {
	seedConflict();
	open(wizardApi().handler);
	await user.click(
		await screen.findByRole("button", { name: "Ver na prévia" }),
	);
	await waitFor(() =>
		expect(
			screen.getByRole("heading", { level: 2, name: "Prévia" }),
		).toHaveFocus(),
	);
});

test("above 5.000 locations the notice asks to reduce instead of linking to a preview that is hidden", async () => {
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
	await addRule();
	expect(await screen.findByText(/pegam as mesmas/)).toBeInTheDocument();
	expect(
		screen.getByText(
			/Reduza andares, unidades ou áreas comuns para ver a prévia/,
		),
	).toBeInTheDocument();
	expect(
		screen.queryByRole("button", { name: "Ver na prévia" }),
	).not.toBeInTheDocument();
});
