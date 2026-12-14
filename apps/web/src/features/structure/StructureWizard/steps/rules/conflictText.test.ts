import type {
	AssignmentRule,
	TowerConflict,
} from "../../draft/assignmentRules";
import { conflictText, firstRuleInConflict } from "./conflictText";

const rule = (key: string): AssignmentRule => ({
	key,
	towers: ["a", "b"],
	finals: "all",
	fromFloor: null,
	toFloor: null,
	typology: "x",
});

const rules = [rule("r1"), rule("r2"), rule("r3"), rule("r4")];

const range = (from: number, to: number): number[] =>
	Array.from({ length: to - from + 1 }, (_, at) => from + at);

const conflict = (
	ruleKeys: [string, string],
	tower: string,
	stacks: [number, number[]][],
): TowerConflict => ({
	ruleKeys,
	tower,
	stacks: stacks.map(([final, floors]) => ({ final, floors })),
});

describe("the example of #307", () => {
	const text = conflictText({
		rules,
		conflicts: [
			conflict(["r1", "r2"], "b", [
				[2, range(1, 10)],
				[3, range(1, 5)],
			]),
		],
	});

	test("counts the 10 units of final 02 and the 5 of final 03, not 10 floors for both finals", () => {
		expect(text?.lines).toEqual(["Regras 1 e 2 pegam as mesmas 15 unidades."]);
	});

	test("labels both cards with the other rule", () => {
		expect(text?.cards).toEqual({
			r1: "Conflito com a regra 2",
			r2: "Conflito com a regra 1",
		});
	});

	test("tells what to change", () => {
		expect(text?.closing).toBe("Mude os finais ou os andares de uma delas.");
	});
});

describe("a floor with no unit in the middle of a stack", () => {
	test("does not count the empty floor", () => {
		const text = conflictText({
			rules,
			conflicts: [conflict(["r1", "r2"], "b", [[2, [1, 2, 4, 5]]])],
		});
		expect(text?.lines).toEqual(["Regras 1 e 2 pegam as mesmas 4 unidades."]);
	});
});

describe("one unit", () => {
	test("uses the singular", () => {
		const text = conflictText({
			rules,
			conflicts: [conflict(["r1", "r2"], "b", [[2, [5]]])],
		});
		expect(text?.lines).toEqual(["Regras 1 e 2 pegam a mesma unidade."]);
	});
});

describe("the same pair in two towers", () => {
	test("adds the units of both towers in one line", () => {
		const text = conflictText({
			rules,
			conflicts: [
				conflict(["r2", "r4"], "a", [[2, range(2, 10)]]),
				conflict(["r2", "r4"], "b", [[2, range(3, 8)]]),
			],
		});
		expect(text?.lines).toEqual(["Regras 2 e 4 pegam as mesmas 15 unidades."]);
	});
});

describe("several pairs", () => {
	const text = conflictText({
		rules,
		conflicts: [
			conflict(["r3", "r1"], "a", [[1, range(1, 3)]]),
			conflict(["r1", "r2"], "a", [[1, range(1, 2)]]),
		],
	});

	test("writes one line per pair, lowest rule first, with the lower number first in each", () => {
		expect(text?.lines).toEqual([
			"Regras 1 e 2 pegam as mesmas 2 unidades.",
			"Regras 1 e 3 pegam as mesmas 3 unidades.",
		]);
	});

	test("names every other rule on the card that fights with two", () => {
		expect(text?.cards).toEqual({
			r1: "Conflito com as regras 2 e 3",
			r2: "Conflito com a regra 1",
			r3: "Conflito com a regra 1",
		});
	});
});

describe("the order of the rules", () => {
	test("numbers each rule by its place in the list, whatever order the conflict lists the keys", () => {
		const text = conflictText({
			rules: [rule("r1"), rule("r4"), rule("r3"), rule("r2")],
			conflicts: [conflict(["r4", "r2"], "b", [[2, range(2, 10)]])],
		});
		expect(text?.lines).toEqual(["Regras 2 e 4 pegam as mesmas 9 unidades."]);
		expect(text?.cards).toEqual({
			r4: "Conflito com a regra 4",
			r2: "Conflito com a regra 2",
		});
	});
});

describe("no conflict", () => {
	test("gives no text", () => {
		expect(conflictText({ rules, conflicts: [] })).toBeNull();
	});
});

describe("the rule that Ver regras shows first", () => {
	test("follows the order of the cards, not the order of the keys", () => {
		const cards = [rule("rule-9"), rule("rule-10"), rule("rule-2")];
		expect(
			firstRuleInConflict(cards, [
				conflict(["rule-10", "rule-2"], "a", [[1, [1]]]),
			]),
		).toBe("rule-10");
	});

	test("gives none when no rule is in conflict", () => {
		expect(firstRuleInConflict([rule("r1")], [])).toBeUndefined();
	});
});
