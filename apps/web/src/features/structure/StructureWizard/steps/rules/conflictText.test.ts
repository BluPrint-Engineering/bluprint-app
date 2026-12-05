import type {
	AssignmentRule,
	TowerConflict,
} from "../../draft/assignmentRules";
import { type ConflictTextInput, conflictText } from "./conflictText";

const rule = (key: string, typology: string): AssignmentRule => ({
	key,
	towers: ["a", "b"],
	finals: "all",
	fromFloor: null,
	toFloor: null,
	typology,
});

const range = (from: number, to: number): number[] =>
	Array.from({ length: to - from + 1 }, (_, at) => from + at);

const conflict = (
	ruleKeys: [string, string],
	tower: string,
	finals: number[],
	floors: number[],
): TowerConflict => ({ ruleKeys, tower, finals, floors });

const input = (rest: Partial<ConflictTextInput> = {}): ConflictTextInput => ({
	conflicts: [conflict(["r2", "r4"], "b", [2], range(2, 10))],
	rules: [rule("r1", "x"), rule("r2", "tb"), rule("r3", "x"), rule("r4", "ta")],
	typologyNames: { ta: "Tipologia A", tb: "Tipologia B", x: "Tipologia X" },
	towerNames: { a: "Torre A", b: "Torre B" },
	numbering: "digits",
	sayTower: true,
	...rest,
});

const CLOSING =
	"Cada unidade fica com uma tipologia só. Tire o final ou os andares repetidos de uma das regras para salvar.";

describe("one pair in one tower", () => {
	test("writes the title, the alert line, the closing and a line for each card", () => {
		expect(conflictText(input())).toEqual({
			title: "Duas regras dão tipologia às mesmas unidades",
			lines: [
				"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 202 a 1002, na Torre B.",
			],
			closing: CLOSING,
			cards: {
				r2: [
					"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia A pela regra 4.",
				],
				r4: [
					"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia B pela regra 2.",
				],
			},
		});
	});
});

describe("the same pair in two towers", () => {
	const both = input({
		conflicts: [
			conflict(["r2", "r4"], "a", [2], range(2, 10)),
			conflict(["r2", "r4"], "b", [2], range(3, 8)),
		],
	});

	test("writes one alert line per tower and keeps the title of one pair", () => {
		const text = conflictText(both);
		expect(text?.title).toBe("Duas regras dão tipologia às mesmas unidades");
		expect(text?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 202 a 1002, na Torre A.",
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 302 a 802, na Torre B.",
		]);
	});

	test("writes one card line per tower", () => {
		expect(conflictText(both)?.cards.r2).toEqual([
			"O final 02 da Torre A, do 2º ao 10º andar, já tem a Tipologia A pela regra 4.",
			"O final 02 da Torre B, do 3º ao 8º andar, já tem a Tipologia A pela regra 4.",
		]);
	});
});

describe("two pairs", () => {
	test("uses the title of several pairs and one line per pair", () => {
		const text = conflictText(
			input({
				conflicts: [
					conflict(["r1", "r2"], "a", [1], range(1, 3)),
					conflict(["r2", "r4"], "b", [2], range(2, 10)),
				],
			}),
		);
		expect(text?.title).toBe("Há regras dando tipologia às mesmas unidades");
		expect(text?.lines).toEqual([
			"Regra 1 (Tipologia X) e regra 2 (Tipologia B): 101 a 301, na Torre A.",
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 202 a 1002, na Torre B.",
		]);
	});

	test("gives a rule in both pairs one card line for each", () => {
		const text = conflictText(
			input({
				conflicts: [
					conflict(["r1", "r2"], "a", [1], range(1, 3)),
					conflict(["r2", "r4"], "b", [2], range(2, 10)),
				],
			}),
		);
		expect(text?.cards).toEqual({
			r1: [
				"O final 01 da Torre A, do 1º ao 3º andar, já tem a Tipologia B pela regra 2.",
			],
			r2: [
				"O final 01 da Torre A, do 1º ao 3º andar, já tem a Tipologia X pela regra 1.",
				"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia A pela regra 4.",
			],
			r4: [
				"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia B pela regra 2.",
			],
		});
	});
});

describe("two stacks in conflict", () => {
	const twoStacks = input({
		conflicts: [conflict(["r2", "r4"], "b", [3, 4], range(3, 10))],
	});

	test("writes one span per stack in the alert line", () => {
		expect(conflictText(twoStacks)?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 303 a 1003 e 304 a 1004, na Torre B.",
		]);
	});

	test("uses the plural in the card line", () => {
		expect(conflictText(twoStacks)?.cards.r2).toEqual([
			"Os finais 03 e 04 da Torre B, do 3º ao 10º andar, já têm a Tipologia A pela regra 4.",
		]);
	});

	test("joins three stacks with commas and an and", () => {
		const text = conflictText(
			input({ conflicts: [conflict(["r2", "r4"], "b", [1, 2, 3], [5, 6])] }),
		);
		expect(text?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 501 a 601, 502 a 602 e 503 a 603, na Torre B.",
		]);
		expect(text?.cards.r2).toEqual([
			"Os finais 01, 02 e 03 da Torre B, do 5º ao 6º andar, já têm a Tipologia A pela regra 4.",
		]);
	});
});

describe("one floor only", () => {
	const oneFloor = input({
		conflicts: [conflict(["r2", "r4"], "b", [2], [5])],
	});

	test("names only the unit in the alert line", () => {
		expect(conflictText(oneFloor)?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 502, na Torre B.",
		]);
	});

	test("says the floor in the card line", () => {
		expect(conflictText(oneFloor)?.cards.r2).toEqual([
			"O final 02 da Torre B, no 5º andar, já tem a Tipologia A pela regra 4.",
		]);
	});

	test("lists the units of two stacks on the one floor", () => {
		const text = conflictText(
			input({ conflicts: [conflict(["r2", "r4"], "b", [2, 3], [5])] }),
		);
		expect(text?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 502 e 503, na Torre B.",
		]);
		expect(text?.cards.r2).toEqual([
			"Os finais 02 e 03 da Torre B, no 5º andar, já têm a Tipologia A pela regra 4.",
		]);
	});
});

describe("without saying the tower", () => {
	const unnamed = input({ sayTower: false });

	test("leaves the tower out of the alert line", () => {
		expect(conflictText(unnamed)?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 202 a 1002.",
		]);
	});

	test("leaves the tower out of the card line", () => {
		expect(conflictText(unnamed)?.cards).toEqual({
			r2: [
				"O final 02, do 2º ao 10º andar, já tem a Tipologia A pela regra 4.",
			],
			r4: [
				"O final 02, do 2º ao 10º andar, já tem a Tipologia B pela regra 2.",
			],
		});
	});
});

describe("the order of the rules", () => {
	test("swapping the two rules gives the same texts with the numbers swapped", () => {
		const swapped = input({
			rules: [
				rule("r1", "x"),
				rule("r4", "ta"),
				rule("r3", "x"),
				rule("r2", "tb"),
			],
		});
		expect(conflictText(swapped)).toEqual({
			title: "Duas regras dão tipologia às mesmas unidades",
			lines: [
				"Regra 2 (Tipologia A) e regra 4 (Tipologia B): 202 a 1002, na Torre B.",
			],
			closing: CLOSING,
			cards: {
				r2: [
					"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia A pela regra 2.",
				],
				r4: [
					"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia B pela regra 4.",
				],
			},
		});
	});

	test("puts the lower rule number first when the conflict lists the keys the other way", () => {
		const text = conflictText(
			input({ conflicts: [conflict(["r4", "r2"], "b", [2], range(2, 10))] }),
		);
		expect(text?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 202 a 1002, na Torre B.",
		]);
	});
});

describe("two rules with the same typology", () => {
	test("write the conflict like any other", () => {
		const text = conflictText(
			input({
				rules: [
					rule("r1", "x"),
					rule("r2", "ta"),
					rule("r3", "x"),
					rule("r4", "ta"),
				],
			}),
		);
		expect(text?.lines).toEqual([
			"Regra 2 (Tipologia A) e regra 4 (Tipologia A): 202 a 1002, na Torre B.",
		]);
		expect(text?.cards.r2).toEqual([
			"O final 02 da Torre B, do 2º ao 10º andar, já tem a Tipologia A pela regra 4.",
		]);
	});
});

describe("stacks in letters", () => {
	const lettered = input({
		numbering: "letters",
		conflicts: [conflict(["r2", "r4"], "b", [2, 3], range(2, 10))],
	});

	test("names the units with the letter", () => {
		expect(conflictText(lettered)?.lines).toEqual([
			"Regra 2 (Tipologia B) e regra 4 (Tipologia A): 2B a 10B e 2C a 10C, na Torre B.",
		]);
	});

	test("names the stacks with the letter in the card line", () => {
		expect(conflictText(lettered)?.cards.r2).toEqual([
			"Os finais B e C da Torre B, do 2º ao 10º andar, já têm a Tipologia A pela regra 4.",
		]);
	});
});

describe("no conflict", () => {
	test("gives no title and no line", () => {
		expect(conflictText(input({ conflicts: [] }))).toBeNull();
	});
});
