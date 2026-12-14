import type { WizardDraft } from "../draft/wizardDraftFormat";
import { buildPlan } from "./buildPlan";
import { draftOf, identity } from "./buildPlanFixtures";

const typeOf = (
	key: string,
	name: string,
	rooms: string[] = [],
	locationType: "unit" | "common_area" = "unit",
) => ({
	key,
	name,
	rooms,
	locationType,
});

const ruleOf = (
	typology: string,
	rest: Partial<WizardDraft["rules"][number]> = {},
) => ({
	key: `rule-${typology}-${Math.random()}`,
	towers: ["tower-0"],
	finals: "all" as "all" | number[],
	fromFloor: null as number | null,
	toFloor: null as number | null,
	typology,
	...rest,
});

const typesOfUnits = (plan: ReturnType<typeof buildPlan>) =>
	plan.towers.flatMap((tower) =>
		tower.floors.flatMap((floor) =>
			floor.units.map((unit) => `${unit.name}:${unit.typology ?? "-"}`),
		),
	);

describe("buildPlan typologies", () => {
	test("applies the starting typology to every unit of every floor", () => {
		const plan = buildPlan(
			draftOf([{ last: "2", finals: "01, 02" }]),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual([
			"101:Tipologia A",
			"102:Tipologia A",
			"201:Tipologia A",
			"202:Tipologia A",
		]);
		expect(plan.untyped).toBe(0);
		expect(plan.typologyCounts).toEqual([
			expect.objectContaining({ name: "Tipologia A", units: 4 }),
		]);
		const [type] = plan.typologies;
		expect(plan.locations.filter((l) => l.type === "unit")).toSatisfy(
			(units: typeof plan.locations) =>
				units.every((unit) => unit.typologyId === type?.id),
		);
	});

	test("gives odd and even stacks their own typology", () => {
		const plan = buildPlan(
			draftOf([{ last: "2", finals: "01, 04" }], {
				typologies: [typeOf("a", "A"), typeOf("b", "B")],
				rules: [
					ruleOf("a", { finals: [1, 3] }),
					ruleOf("b", { finals: [2, 4] }),
				],
			}),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual([
			"101:A",
			"102:B",
			"103:A",
			"104:B",
			"201:A",
			"202:B",
			"203:A",
			"204:B",
		]);
		expect(plan.typologyCounts.map(({ name, units }) => [name, units])).toEqual(
			[
				["A", 4],
				["B", 4],
			],
		);
	});

	test("applies a rule only inside its floor range and leaves the rest without a typology", () => {
		const plan = buildPlan(
			draftOf([{ first: "1", last: "4", finals: "01" }], {
				typologies: [typeOf("a", "A")],
				rules: [ruleOf("a", { fromFloor: 2, toFloor: 3 })],
			}),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual(["101:-", "201:A", "301:A", "401:-"]);
		expect(plan.untyped).toBe(2);
		expect(
			plan.locations.filter((l) => l.type === "unit").map((l) => l.typologyId),
		).toEqual([undefined, "typology:a", "typology:a", undefined]);
	});

	test("reads a blank bound as open and a floor past the last as covered by an open end", () => {
		const plan = buildPlan(
			draftOf([{ first: "1", last: "3", finals: "01" }], {
				typologies: [typeOf("a", "A"), typeOf("c", "Cobertura")],
				rules: [ruleOf("c", { fromFloor: 3 }), ruleOf("a", { toFloor: 2 })],
			}),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual(["101:A", "201:A", "301:Cobertura"]);
	});

	test("leaves a unit two rules reach without a typology and out of every count", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01, 02" }], {
				typologies: [typeOf("a", "A"), typeOf("b", "B")],
				rules: [
					ruleOf("b", { key: "rule-b", finals: [2] }),
					ruleOf("a", { key: "rule-a" }),
				],
			}),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual(["101:A", "102:-"]);
		expect(
			plan.locations.filter((l) => l.type === "unit").map((l) => l.typologyId),
		).toEqual(["typology:a", undefined]);
		expect(plan.untyped).toBe(0);
		expect(plan.typologyCounts.map(({ name, units }) => [name, units])).toEqual(
			[["A", 1]],
		);
		expect(plan.conflicts).toEqual([
			{
				ruleKeys: ["rule-a", "rule-b"],
				tower: "tower-0",
				stacks: [{ final: 2, floors: [1] }],
			},
		]);
	});

	test("reports a conflict between rules with the same typology", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01" }], {
				typologies: [typeOf("a", "A")],
				rules: [
					ruleOf("a", { key: "rule-1" }),
					ruleOf("a", { key: "rule-2", fromFloor: 1 }),
				],
			}),
			identity,
		);

		expect(plan.conflicts).toHaveLength(1);
		expect(typesOfUnits(plan)).toEqual(["101:-"]);
		expect(plan.untyped).toBe(0);
	});

	test("counts the units each rule reaches, including a rule that reaches none", () => {
		const plan = buildPlan(
			draftOf([{ first: "1", last: "3", finals: "01, 02" }], {
				typologies: [typeOf("a", "A")],
				rules: [
					ruleOf("a", { key: "rule-all" }),
					ruleOf("a", { key: "rule-two", finals: [2], fromFloor: 2 }),
					ruleOf("a", { key: "rule-void", finals: [4] }),
				],
			}),
			identity,
		);

		expect(plan.unitsByRule).toEqual({
			"rule-all": 6,
			"rule-two": 2,
			"rule-void": 0,
		});
	});

	test("keeps each tower's rules to that tower", () => {
		const plan = buildPlan(
			draftOf(
				[
					{ last: "1", finals: "01" },
					{ last: "1", finals: "01" },
				],
				{
					typologies: [typeOf("a", "A"), typeOf("b", "B")],
					rules: [
						ruleOf("a", { towers: ["tower-0"] }),
						ruleOf("b", { towers: ["tower-1"] }),
					],
				},
			),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual(["101:A", "101:B"]);
	});

	test("leaves a unit without a typology when no rule reaches its stack", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01, 03" }], {
				typologies: [typeOf("a", "A")],
				rules: [ruleOf("a", { finals: [1] })],
			}),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual(["101:A", "102:-", "103:-"]);
		expect(plan.untyped).toBe(2);
		expect(plan.typologyCounts).toHaveLength(1);
	});

	test("gives no typology from a rule without finals", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01" }], {
				typologies: [typeOf("a", "A")],
				rules: [ruleOf("a", { finals: [] })],
			}),
			identity,
		);

		expect(plan.untyped).toBe(1);
	});

	test("sends every typology with its rooms in order, including one no unit uses", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01" }], {
				typologies: [
					typeOf("a", " Tipologia  A ", ["Sala", "Cozinha"]),
					typeOf("b", "Cobertura", ["Terraço"]),
				],
				rules: [ruleOf("a")],
			}),
			identity,
		);

		expect(plan.typologies).toEqual([
			{
				id: "typology:a",
				name: "Tipologia A",
				locationType: "unit",
				rooms: [
					{ id: "typology:a:room:0", name: "Sala" },
					{ id: "typology:a:room:1", name: "Cozinha" },
				],
			},
			{
				id: "typology:b",
				name: "Cobertura",
				locationType: "unit",
				rooms: [{ id: "typology:b:room:0", name: "Terraço" }],
			},
		]);
		expect(plan.typologyCounts.map(({ name }) => name)).toEqual([
			"Tipologia A",
		]);
	});

	test("leaves a unit without a typology when its rule points at a typology that is gone", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01" }], {
				typologies: [],
				rules: [ruleOf("gone")],
			}),
			identity,
		);

		expect(typesOfUnits(plan)).toEqual(["101:-"]);
	});

	test("gives the entrance hall, the floor halls and a common area the chosen common-area typology", () => {
		const plan = buildPlan(
			draftOf(
				[
					{
						last: "1",
						finals: "01",
						ground: true,
						hall: true,
						entranceTypology: "hall",
						hallTypology: "hall",
					},
				],
				{
					typologies: [
						typeOf("a", "Tipologia A"),
						typeOf("hall", "Hall padrão", ["Circulação"], "common_area"),
					],
					projectAreas: [{ key: "area-7", name: "Guarita", typology: "hall" }],
					rules: [ruleOf("a")],
				},
			),
			identity,
		);

		expect(
			plan.typologies.map(({ name, locationType }) => [name, locationType]),
		).toEqual([
			["Tipologia A", "unit"],
			["Hall padrão", "common_area"],
		]);
		const hallId = "typology:hall";
		expect(
			plan.locations
				.filter((location) => location.type === "common_area")
				.map(({ name, typologyId }) => [name, typologyId]),
		).toEqual([
			["Hall de entrada", hallId],
			["Hall", hallId],
			["Guarita", hallId],
		]);
	});

	test("keeps the ground floor and the halls without a typology", () => {
		const plan = buildPlan(
			draftOf([{ last: "1", finals: "01", ground: true, hall: true }]),
			identity,
		);

		expect(plan.untyped).toBe(0);
		expect(
			plan.locations
				.filter((l) => l.type !== "unit")
				.every((location) => location.typologyId === undefined),
		).toBe(true);
	});
});
