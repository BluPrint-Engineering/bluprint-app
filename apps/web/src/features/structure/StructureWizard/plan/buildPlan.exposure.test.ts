import { draftOf } from "../draft/wizardDraftFixtures";
import type { RuleDraft, WizardDraft } from "../draft/wizardDraftFormat";
import { buildPlan } from "./buildPlan";

const identity = (key: string) => key;

const typology = (key: string, name: string) => ({
	key,
	name,
	rooms: [],
	locationType: "unit" as const,
});

const rule = (
	key: string,
	finals: number[],
	typologyKey: string,
): RuleDraft => ({
	key,
	towers: ["tower-0"],
	finals,
	fromFloor: null,
	toFloor: null,
	typology: typologyKey,
});

function ruled(): WizardDraft {
	return {
		...draftOf({ last: "1", finals: "01, 03", ground: false, hall: false }),
		typologies: [typology("tA", "Tipologia A"), typology("tB", "Tipologia B")],
		rules: [
			rule("r1", [1], "tA"),
			rule("r2", [3], "tA"),
			rule("r3", [3], "tB"),
		],
	};
}

describe("what the plan says of each unit", () => {
	test("gives the address, the typology key, the rule and the range of a unit with one rule", () => {
		const [first] =
			buildPlan(ruled(), identity).towers[0]?.floors[0]?.units ?? [];

		expect(first).toEqual({
			key: "tower:tower-0:floor:1:unit:1",
			name: "101",
			typology: "Tipologia A",
			typologyKey: "tA",
			conflict: false,
			rule: "r1",
			range: "range-0-0",
		});
	});

	test("marks a unit in conflict, with no typology and no rule", () => {
		const units = buildPlan(ruled(), identity).towers[0]?.floors[0]?.units;

		expect(units?.[2]).toEqual({
			key: "tower:tower-0:floor:1:unit:3",
			name: "103",
			typology: null,
			typologyKey: null,
			conflict: true,
			rule: null,
			range: "range-0-0",
		});
	});

	test("gives a unit no rule reaches no typology, no rule and no conflict", () => {
		const units = buildPlan(ruled(), identity).towers[0]?.floors[0]?.units;

		expect(units?.[1]).toEqual({
			key: "tower:tower-0:floor:1:unit:2",
			name: "102",
			typology: null,
			typologyKey: null,
			conflict: false,
			rule: null,
			range: "range-0-0",
		});
	});

	test("names the range that generated each floor", () => {
		const draft: WizardDraft = {
			...draftOf({
				ground: false,
				hall: false,
				ranges: [
					{ first: "1", last: "2", finals: "01" },
					{ first: "3", last: "3", finals: "01, 02" },
				],
			}),
		};

		const floors = buildPlan(draft, identity).towers[0]?.floors ?? [];

		expect(floors.map(({ units }) => units.map(({ range }) => range))).toEqual([
			["range-0-0"],
			["range-0-0"],
			["range-0-1", "range-0-1"],
		]);
	});
});

describe("what the plan says of each common area", () => {
	const draft: WizardDraft = {
		...draftOf(
			{ last: "1", finals: "01", ground: true, hall: true, hallTypology: "tH" },
			{ last: "1", finals: "01", ground: false, hall: false },
		),
		projectAreas: [{ key: "p1", name: " Guarita ", typology: "tG" }],
		towerAreas: [
			{ key: "t1", name: "Salão de festas", typology: null, towers: "all" },
		],
		floorAreas: [
			{
				key: "f1",
				tower: "tower-0",
				floor: { kind: "numbered", number: 1 },
				name: "Terraço",
				typology: "tT",
			},
		],
	};
	const plan = buildPlan(draft, identity);

	test("says what each area of a floor is, with its address and typology", () => {
		expect(
			plan.towers[0]?.floors.map(({ key, areas }) => [key, areas]),
		).toEqual([
			[
				"tower:tower-0:ground",
				[
					{
						key: "tower:tower-0:ground:hall",
						name: "Hall de entrada",
						kind: "entranceHall",
						typologyKey: null,
					},
				],
			],
			[
				"tower:tower-0:floor:1",
				[
					{
						key: "tower:tower-0:floor:1:hall",
						name: "Hall",
						kind: "floorHall",
						typologyKey: "tH",
					},
					{
						key: "tower:tower-0:floor:1:area:f1",
						name: "Terraço",
						kind: "floorArea",
						typologyKey: "tT",
					},
				],
			],
		]);
	});

	test("lists the areas of each tower and of the project", () => {
		expect(plan.towers.map(({ areas }) => areas)).toEqual([
			[
				{
					key: "tower:tower-0:area:t1",
					name: "Salão de festas",
					typologyKey: null,
				},
			],
			[
				{
					key: "tower:tower-1:area:t1",
					name: "Salão de festas",
					typologyKey: null,
				},
			],
		]);
		expect(plan.projectAreas).toEqual([
			{ key: "project:area:p1", name: "Guarita", typologyKey: "tG" },
		]);
	});
});

describe("the locations that receive a discipline", () => {
	const draft: WizardDraft = {
		...draftOf(
			{ last: "1", finals: "01", ground: true, hall: true },
			{ last: "1", finals: "01", ground: false, hall: false },
		),
		projectAreas: [{ key: "p1", name: "Guarita", typology: null }],
		towerAreas: [
			{ key: "t1", name: "Salão de festas", typology: null, towers: "all" },
		],
		floorAreas: [
			{
				key: "g1",
				tower: "tower-0",
				floor: { kind: "ground" },
				name: "Salão",
				typology: null,
			},
			{
				key: "f1",
				tower: "tower-1",
				floor: { kind: "numbered", number: 1 },
				name: "Terraço",
				typology: null,
			},
		],
	};

	test("lists every unit and common area with its type, tower and floor", () => {
		expect(buildPlan(draft, identity).disciplineLocations).toEqual([
			{
				address: "tower:tower-0:ground:hall",
				type: "common_area",
				tower: "tower:tower-0",
				floor: "tower:tower-0:ground",
			},
			{
				address: "tower:tower-0:ground:area:g1",
				type: "common_area",
				tower: "tower:tower-0",
				floor: "tower:tower-0:ground",
			},
			{
				address: "tower:tower-0:floor:1:unit:1",
				type: "unit",
				tower: "tower:tower-0",
				floor: "tower:tower-0:floor:1",
			},
			{
				address: "tower:tower-0:floor:1:hall",
				type: "common_area",
				tower: "tower:tower-0",
				floor: "tower:tower-0:floor:1",
			},
			{
				address: "tower:tower-0:area:t1",
				type: "common_area",
				tower: "tower:tower-0",
				floor: null,
			},
			{
				address: "tower:tower-1:floor:1:unit:1",
				type: "unit",
				tower: "tower:tower-1",
				floor: "tower:tower-1:floor:1",
			},
			{
				address: "tower:tower-1:floor:1:area:f1",
				type: "common_area",
				tower: "tower:tower-1",
				floor: "tower:tower-1:floor:1",
			},
			{
				address: "tower:tower-1:area:t1",
				type: "common_area",
				tower: "tower:tower-1",
				floor: null,
			},
			{
				address: "project:area:p1",
				type: "common_area",
				tower: null,
				floor: null,
			},
		]);
	});

	test("is exactly the units and common areas of the request", () => {
		const plan = buildPlan(draft, identity);

		const requested = plan.locations
			.filter(({ type }) => type === "unit" || type === "common_area")
			.map(({ id }) => id)
			.sort();
		expect(
			plan.disciplineLocations.map(({ address }) => address).sort(),
		).toEqual(requested);
	});

	test("leaves out the towers a range cannot read", () => {
		const broken: WizardDraft = {
			...draft,
			towers: draft.towers.map((tower, at) =>
				at === 1
					? {
							...tower,
							ranges: tower.ranges.map((range) => ({ ...range, last: "" })),
						}
					: tower,
			),
		};

		const addresses = buildPlan(broken, identity).disciplineLocations.map(
			({ address }) => address,
		);

		expect(
			addresses.some((address) => address.startsWith("tower:tower-1")),
		).toBe(false);
	});
});
