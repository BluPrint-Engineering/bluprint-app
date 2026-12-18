import { describe, expect, test } from "vitest";
import { floor, tower } from "@/test/structureApi/builders";
import { buildPlan } from "../plan/buildPlan";
import { identity } from "./addFloorsFixtures";
import { positionsForNewFloors } from "./floorPosition";
import { extendFacts } from "./towerNow";
import { extendedDraft } from "./wizardDraftStart";
import { validateDraft } from "./wizardDraftValidation";

describe("a new floor's place among the ones the tower has", () => {
	const stored = tower("Torre A", [
		floor("Térreo", [], ["Hall de entrada"], 0),
		floor("2º andar", ["201"], [], 1),
		floor("3º andar", ["301"], [], 2),
		floor("4º andar", ["401"], [], 3),
		floor("5º andar", ["501"], [], 4),
		floor("6º andar", ["601"], [], 5),
		floor("7º andar", ["701"], [], 6),
		floor("9º andar", ["901"], [], 7),
		floor("10º andar", ["1001"], [], 8),
		floor("Cobertura", ["Cob 1"], [], 9),
	]);

	function added(ranges: { first: string; last: string; finals: string }[]) {
		const draft = extendedDraft(stored, []);
		const one = draft.towers[0];
		if (!one) throw new Error("no tower");
		one.ranges = ranges.map((range) => ({
			key: `r-${range.first}`,
			...range,
			noUnits: range.finals === "",
		}));
		return buildPlan(draft, identity, extendFacts(stored, true));
	}

	test("puts the 1º before the 2º and the 8º between the 7º and the 9º", () => {
		const built = added([
			{ first: "8", last: "8", finals: "01" },
			{ first: "1", last: "1", finals: "01" },
		]);

		expect(
			built.locations
				.filter(({ type }) => type === "floor")
				.map(({ name, position }) => [name, position]),
		).toEqual([
			["1º andar", 1],
			["8º andar", 8],
		]);
	});

	test("uses the same positions when a removed floor left a gap", () => {
		const holed = tower("Torre A", [
			floor("Térreo", [], ["Hall de entrada"], 0),
			floor("2º andar", ["201"], [], 1),
			floor("3º andar", ["301"], [], 2),
			floor("5º andar", ["501"], [], 4),
			floor("6º andar", ["601"], [], 5),
			floor("7º andar", ["701"], [], 6),
			floor("9º andar", ["901"], [], 7),
			floor("10º andar", ["1001"], [], 8),
			floor("Cobertura", ["Cob 1"], [], 9),
		]);
		const draft = extendedDraft(holed, []);
		const one = draft.towers[0];
		if (!one) throw new Error("no tower");
		one.ranges = [
			{ key: "low", first: "1", last: "1", finals: "01", noUnits: false },
			{ key: "mid", first: "8", last: "8", finals: "01", noUnits: false },
		];

		expect(
			positionsForNewFloors(extendFacts(holed, true).storedFloors, [8, 1]),
		).toEqual(
			new Map([
				[1, 1],
				[8, 8],
			]),
		);
		expect(
			buildPlan(draft, identity, extendFacts(holed, true))
				.locations.filter(({ type }) => type === "floor")
				.map(({ name, position }) => [name, position]),
		).toEqual([
			["1º andar", 1],
			["8º andar", 8],
		]);
	});

	test("aims at the floor after the gap so a floor filling a hole still pushes the ones above", () => {
		const holed = tower("Torre A", [
			floor("Térreo", [], ["Hall de entrada"], 0),
			floor("1º andar", ["101"], [], 1),
			floor("2º andar", ["201"], [], 2),
			floor("3º andar", ["301"], [], 3),
			floor("5º andar", ["501"], [], 5),
			floor("6º andar", ["601"], [], 6),
			floor("7º andar", ["701"], [], 7),
			floor("8º andar", ["801"], [], 8),
			floor("9º andar", ["901"], [], 9),
			floor("10º andar", ["1001"], [], 10),
			floor("Cobertura", ["Cob 1"], [], 11),
		]);
		const draft = extendedDraft(holed, []);
		const one = draft.towers[0];
		if (!one) throw new Error("no tower");
		one.ranges = [
			{ key: "hole", first: "4", last: "4", finals: "01", noUnits: false },
			{ key: "top", first: "11", last: "11", finals: "01", noUnits: false },
		];

		expect(
			buildPlan(draft, identity, extendFacts(holed, true))
				.locations.filter(({ type }) => type === "floor")
				.map(({ name, position }) => [name, position]),
		).toEqual([
			["4º andar", 5],
			["11º andar", 12],
		]);
	});

	test("refuses the 9º the tower already has and a final a renamed unit already uses", () => {
		const draft = extendedDraft(stored, []);
		const one = draft.towers[0];
		if (!one) throw new Error("no tower");
		one.ranges = [
			{ key: "nine", first: "9", last: "9", finals: "01", noUnits: false },
		];

		expect(validateDraft(draft, extendFacts(stored, true))).toEqual({
			"nine-first": "A Torre A já tem o 9º andar.",
		});

		const renamed = tower("Torre A", [floor("10º andar", ["1101"], [], 0)]);
		const again = extendedDraft(renamed, []);
		const range = again.towers[0]?.ranges[0];
		if (!range) throw new Error("no range");
		range.last = "11";
		range.finals = "01";

		expect(validateDraft(again, extendFacts(renamed, true))).toEqual({
			[`${range.key}-first`]:
				"A Torre A já tem a unidade 1101.\nUse outro andar ou outros finais.",
		});
	});

	test("speaks of the obra when the only tower already has the unit", () => {
		const renamed = tower("Torre A", [floor("12º andar", ["1301"], [], 0)]);
		const draft = extendedDraft(renamed, []);
		const range = draft.towers[0]?.ranges[0];
		if (!range) throw new Error("no range");
		range.last = "13";
		range.finals = "01";

		expect(validateDraft(draft, extendFacts(renamed, false))).toEqual({
			[`${range.key}-first`]:
				"A obra já tem a unidade 1301.\nUse outro andar ou outros finais.",
		});
	});
});
