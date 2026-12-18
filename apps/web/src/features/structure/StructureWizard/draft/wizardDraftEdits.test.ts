import { buildPlan } from "../plan/buildPlan";
import {
	nextTowerName,
	withNewRange,
	withNewTypology,
	withNumbering,
	withoutRange,
	withoutTypology,
	withRange,
	withTowerCount,
} from "./wizardDraftEdits";
import { draftOf } from "./wizardDraftFixtures";
import type {
	FloorAreaDraft,
	RuleDraft,
	WizardDraft,
} from "./wizardDraftFormat";
import { withCleanRules, withNewRule } from "./wizardDraftRules";
import { initialDraft } from "./wizardDraftStart";
import {
	firstInvalidField,
	ruleFieldId,
	typologyFieldId,
	validateDraft,
} from "./wizardDraftValidation";

const finalsOf = (draft: WizardDraft) =>
	draft.towers.map((tower) => tower.ranges.map((range) => range.finals));

const unitNames = (draft: WizardDraft) =>
	buildPlan(draft, (key) => key)
		.locations.filter(({ type }) => type === "unit")
		.map(({ name }) => name);

describe("nextTowerName", () => {
	test.each([
		["Torre A", "Torre B"],
		["Torre B", "Torre C"],
		["Bloco Y", "Bloco Z"],
		["Torre Z", "Torre AA"],
		["A", "B"],
		["Torre 1", "Torre 2"],
		["  Torre B  ", "Torre C"],
		["Residencial", ""],
	])("follows %s with %s", (previous, next) => {
		expect(nextTowerName(previous)).toBe(next);
	});
});

describe("withTowerCount", () => {
	test("copies the previous tower's ranges and ground floor with the next letter, without the hall", () => {
		const draft = draftOf({
			name: "Torre A",
			hall: true,
			ground: false,
			ranges: [
				{ first: "2", last: "10", finals: "01, 02" },
				{ first: "11", last: "17", finals: "01", noUnits: false },
			],
		});

		const grown = withTowerCount(withTowerCount(draft, 2), 3);

		expect(grown.towers.map((tower) => tower.name)).toEqual([
			"Torre A",
			"Torre B",
			"Torre C",
		]);
		expect(grown.towers[2]).toMatchObject({ ground: false, hall: false });
		expect(
			grown.towers[2]?.ranges.map(({ first, last, finals }) => [
				first,
				last,
				finals,
			]),
		).toEqual([
			["2", "10", "01, 02"],
			["11", "17", "01"],
		]);
		const keys = grown.towers.flatMap((tower) =>
			tower.ranges.map(({ key }) => key),
		);
		expect(new Set(keys).size).toBe(keys.length);
	});

	test("keeps what the person already typed when the count goes down and up again", () => {
		const draft = withTowerCount(draftOf({}, { last: "8" }), 1);

		expect(draft.towers).toHaveLength(1);
		expect(withTowerCount(draft, 2).towers[1]?.ranges[0]?.last).toBe("12");
	});

	test("drops a one-floor area whose tower the count removes", () => {
		const draft = withTowerCount(draftOf({}), 2);
		const kept = draft.towers[0]?.key ?? "";
		const removed = draft.towers[1]?.key ?? "";
		const stay: FloorAreaDraft = {
			key: "stay",
			tower: kept,
			floor: { kind: "numbered", number: 12 },
			name: "Academia",
			typology: null,
		};
		const gone: FloorAreaDraft = {
			key: "gone",
			tower: removed,
			floor: { kind: "ground" },
			name: "Terraço",
			typology: null,
		};

		expect(
			withTowerCount({ ...draft, floorAreas: [stay, gone] }, 1).floorAreas,
		).toEqual([stay]);
	});

	test("never goes below one tower", () => {
		expect(withTowerCount(draftOf({}), 0).towers).toHaveLength(1);
	});

	test("grows past a dozen towers", () => {
		expect(withTowerCount(draftOf({}), 30).towers).toHaveLength(30);
	});

	test("drops a removed tower from a tower area and leaves all alone", () => {
		const draft = draftOf({}, {}, {});
		const withAreas: WizardDraft = {
			...draft,
			towerAreas: [
				{
					key: "area-1",
					name: "Salão de festas",
					typology: null,
					towers: ["tower-0", "tower-2"],
				},
				{
					key: "area-2",
					name: "Academia",
					typology: null,
					towers: "all",
				},
			],
		};

		const shrunk = withTowerCount(withAreas, 2);

		expect(shrunk.towerAreas.map((area) => area.towers)).toEqual([
			["tower-0"],
			"all",
		]);
	});
});

describe("ranges in the draft", () => {
	test("starts a new range on the floor above the last one", () => {
		const draft = withNewRange(draftOf({ first: "2", last: "10" }), 0);

		expect(draft.towers[0]?.ranges[1]).toMatchObject({
			first: "11",
			last: "",
			finals: "",
			noUnits: false,
		});
	});

	test("leaves the first floor of a new range empty when the last one is not a floor", () => {
		const draft = withNewRange(draftOf({ first: "2", last: "1a" }), 0);

		expect(draft.towers[0]?.ranges[1]?.first).toBe("");
	});

	test("changes and takes out one range of one tower", () => {
		const draft = draftOf(
			{ ranges: [{ first: "1" }, { first: "13", last: "14" }] },
			{},
		);

		const changed = withRange(draft, 0, "range-0-1", { noUnits: true });
		expect(changed.towers[0]?.ranges[1]?.noUnits).toBe(true);
		expect(changed.towers[1]?.ranges[0]?.noUnits).toBe(false);

		const removed = withoutRange(changed, 0, "range-0-0");
		expect(removed.towers[0]?.ranges.map(({ key }) => key)).toEqual([
			"range-0-1",
		]);
	});
});

describe("withNumbering", () => {
	test("turns the typed finals into letters by position and back", () => {
		const draft = draftOf({
			ranges: [
				{ first: "2", last: "10", finals: "01, 02" },
				{ first: "11", last: "17", finals: "1 4" },
			],
		});

		const letters = withNumbering(draft, "letters").draft;
		if (!letters) throw new Error("refused");
		expect(letters.numbering).toBe("letters");
		expect(finalsOf(letters)).toEqual([["A, B", "A, D"]]);
		expect(unitNames(letters).slice(0, 2)).toEqual(["2A", "2B"]);

		const digits = withNumbering(letters, "digits").draft;
		if (!digits) throw new Error("refused");
		expect(finalsOf(digits)).toEqual([["01, 02", "01, 04"]]);
	});

	test("leaves finals that cannot be read as typed", () => {
		const draft = draftOf({ finals: "01, x" });

		expect(finalsOf(withNumbering(draft, "letters").draft ?? draft)).toEqual([
			["01, x"],
		]);
	});

	test("refuses letters when a range has more than 26 finals, naming the range", () => {
		const draft = draftOf(
			{ ranges: [{ finals: "01, 02" }, { first: "13", finals: "01, 28" }] },
			{},
		);

		expect(withNumbering(draft, "letters")).toEqual({
			refusal:
				"A faixa 2 da Torre A tem 28 finais.\nCom letras, o máximo é 26, de A a Z.",
		});
	});

	test("names the only tower Torre A in the refusal", () => {
		expect(
			withNumbering(draftOf({ name: "", finals: "01, 30" }), "letters").refusal,
		).toBe(
			"A faixa 1 da Torre A tem 30 finais.\nCom letras, o máximo é 26, de A a Z.",
		);
	});

	test.each([
		["27, 28", "28"],
		["05, 30", "30"],
	])(
		"refuses letters when finals %s go past Z, naming the highest final",
		(finals, highest) => {
			const draft = draftOf(
				{ ranges: [{ finals: "01, 02" }, { first: "13", finals }] },
				{},
			);

			expect(withNumbering(draft, "letters")).toEqual({
				refusal: `A faixa 2 da Torre A vai até o final ${highest}.\nCom letras, o máximo é 26, de A a Z.`,
			});
		},
	);

	test("keeps hidden finals past Z as typed through letters and back", () => {
		const draft = draftOf({
			ranges: [
				{ finals: "01, 02" },
				{ first: "13", finals: "05, 30", noUnits: true },
			],
		});

		const letters = withNumbering(draft, "letters").draft;
		if (!letters) throw new Error("refused");
		expect(finalsOf(letters)).toEqual([["A, B", "05, 30"]]);

		const digits = withNumbering(letters, "digits").draft;
		if (!digits) throw new Error("refused");
		expect(finalsOf(digits)).toEqual([["01, 02", "05, 30"]]);
	});
});

describe("the team's hostile sequence", () => {
	test("keeps every step of the request true from typing to the overlap", () => {
		let draft = draftOf({
			ranges: [
				{ first: "2", last: "10", finals: "01, 02" },
				{ first: "11", last: "17", finals: "01" },
			],
		});
		draft = withTowerCount(draft, 2);
		draft = withRange(draft, 1, draft.towers[1]?.ranges[0]?.key ?? "", {
			finals: "01, 04",
		});
		draft = withoutRange(draft, 1, draft.towers[1]?.ranges[1]?.key ?? "");

		const letters = withNumbering(draft, "letters").draft;
		if (!letters) throw new Error("refused");
		expect(finalsOf(letters)).toEqual([["A, B", "A"], ["A, D"]]);
		expect(unitNames(letters).slice(0, 2)).toEqual(["2A", "2B"]);
		const back = withNumbering(letters, "digits").draft;
		if (!back) throw new Error("refused");
		expect(finalsOf(back)).toEqual([["01, 02", "01"], ["01, 04"]]);

		draft = withRange(back, 1, back.towers[1]?.ranges[0]?.key ?? "", {
			finals: "03, 04",
		});
		draft = {
			...draft,
			towers: draft.towers.map((tower, index) => ({
				...tower,
				ground: true,
				hall: index === 0,
			})),
		};
		let plan = buildPlan(draft, (key) => key);
		expect(plan.spend).toEqual({
			units: 25 + 18,
			floorHalls: 16,
			entranceHalls: 2,
			otherAreas: 0,
		});
		expect(unitNames(draft).filter((name) => name.startsWith("2"))).toEqual([
			"201",
			"202",
			"203",
			"204",
		]);

		draft = withNewRange(draft, 0);
		draft = withRange(draft, 0, draft.towers[0]?.ranges[2]?.key ?? "", {
			first: "10",
			last: "10",
			finals: "01",
		});
		plan = buildPlan(draft, (key) => key);
		expect(plan.towers[0]?.state).toBe("invalid");
		expect(plan.spend).toEqual({
			units: 18,
			floorHalls: 0,
			entranceHalls: 1,
			otherAreas: 0,
		});

		draft = withRange(draft, 0, draft.towers[0]?.ranges[2]?.key ?? "", {
			first: "18",
			last: "18",
			finals: "01, 28",
		});
		expect(withNumbering(draft, "letters").refusal).toBe(
			"A faixa 3 da Torre A tem 28 finais.\nCom letras, o máximo é 26, de A a Z.",
		);
	});
});

describe("typologies in the draft", () => {
	test("starts with one typology applied to every final and floor of the first tower", () => {
		const draft = initialDraft();

		expect(draft.typologies).toEqual([
			expect.objectContaining({ name: "Tipologia A", rooms: [] }),
		]);
		expect(draft.rules).toEqual([
			expect.objectContaining({
				towers: [draft.towers[0]?.key],
				finals: "all",
				fromFloor: null,
				toFloor: null,
				typology: draft.typologies[0]?.key,
			}),
		]);
	});

	test("gives a new tower no rule, so it keeps no typology", () => {
		const draft = initialDraft();

		const three = withTowerCount(draft, 3);

		expect(three.towers).toHaveLength(3);
		expect(three.rules).toEqual(draft.rules);
	});

	test("drops a removed tower from the rules and leaves a rule without a tower empty", () => {
		const [rule] = initialDraft().rules;
		const base = draftOf({}, {}, {});
		const rules = [
			{ ...(rule as RuleDraft), key: "rule-a", towers: ["tower-0", "tower-1"] },
			{ ...(rule as RuleDraft), key: "rule-b", towers: ["tower-1"] },
		];

		const cleaned = withCleanRules(withTowerCount({ ...base, rules }, 1));

		expect(cleaned.rules.map(({ key, towers }) => [key, towers])).toEqual([
			["rule-a", ["tower-0"]],
			["rule-b", []],
		]);
	});

	test("adds a typology with the given name and kind", () => {
		const draft = withNewTypology(
			withNewTypology(initialDraft(), "Hall padrão", "common_area"),
			"Corredor",
			"common_area",
		);

		expect(
			draft.typologies.map(({ name, locationType }) => [name, locationType]),
		).toEqual([
			["Tipologia A", "unit"],
			["Hall padrão", "common_area"],
			["Corredor", "common_area"],
		]);
	});

	test("takes a typology out together with the rules that point at it", () => {
		const draft = withNewTypology(initialDraft(), "Tipologia B", "unit");
		const [first, second] = draft.typologies;

		const only = withoutTypology(draft, first?.key ?? "");

		expect(only.typologies).toEqual([second]);
		expect(only.rules).toEqual([]);
	});

	test("adds a rule for every final and floor of the first tower with the first typology", () => {
		const draft = withNewRule(initialDraft());

		expect(draft.rules).toHaveLength(2);
		expect(draft.rules[1]).toEqual(
			expect.objectContaining({
				towers: [draft.towers[0]?.key],
				finals: "all",
				fromFloor: null,
				toFloor: null,
				typology: draft.typologies[0]?.key,
			}),
		);
		expect(withNewRule({ ...draft, typologies: [] }).rules).toHaveLength(2);
	});

	test("asks for a typology's name and refuses one that repeats an earlier name", () => {
		const draft = withNewTypology(
			withNewTypology(initialDraft(), "Tipologia B", "unit"),
			"Tipologia C",
			"unit",
		);
		const [first, second, third] = draft.typologies;
		const named = {
			...draft,
			typologies: [
				first,
				{ ...second, name: "  " },
				{ ...third, name: " tipologia   a " },
			],
		} as WizardDraft;

		const errors = validateDraft(named);

		expect(errors[typologyFieldId(second?.key ?? "")]).toBe(
			"Informe o nome da tipologia.",
		);
		expect(errors[typologyFieldId(third?.key ?? "")]).toBe(
			"Esse nome já existe nesta obra.",
		);
		expect(errors[typologyFieldId(first?.key ?? "")]).toBeUndefined();
	});

	test("refuses a rule without a tower and a rule without a final, and one that reaches no unit is fine", () => {
		const base = draftOf({ last: "5", finals: "01, 02" });
		const [rule] = initialDraft().rules as [RuleDraft];
		const rules: RuleDraft[] = [
			{ ...rule, key: "rule-none", towers: [] },
			{ ...rule, key: "rule-empty", towers: ["tower-0"], finals: [] },
			{ ...rule, key: "rule-void", towers: ["tower-0"], finals: [4] },
		];

		const errors = validateDraft({ ...base, rules });

		expect(errors).toEqual({
			[ruleFieldId("rule-none", "towers")]: "Escolha ao menos uma torre.",
			[ruleFieldId("rule-empty", "finals")]: "Escolha ao menos um final.",
		});
	});

	test("points firstInvalidField at the typologies section after the towers and areas", () => {
		const base = draftOf({ last: "5" });
		const [rule] = initialDraft().rules as [RuleDraft];
		const bad = {
			...base,
			rules: [{ ...rule, key: "rule-empty", towers: ["tower-0"], finals: [] }],
		};

		expect(firstInvalidField(bad, validateDraft(bad))).toEqual({
			id: ruleFieldId("rule-empty", "finals"),
			section: "types",
		});
	});

	test("accepts the starting draft once the first tower is described", () => {
		const draft = initialDraft();
		const [tower] = draft.towers;
		const filled = {
			...draft,
			towers: tower && [
				{
					...tower,
					ranges: tower.ranges.map((range) => ({
						...range,
						first: "1",
						last: "5",
						finals: "01, 02",
					})),
				},
			],
		} as WizardDraft;

		expect(validateDraft(filled)).toEqual({});
	});
});
