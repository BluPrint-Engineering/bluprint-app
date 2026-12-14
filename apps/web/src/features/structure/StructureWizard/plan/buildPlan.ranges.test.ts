import { buildPlan, reserveUsed } from "./buildPlan";
import { draftOf, identity, namesOf } from "./buildPlanFixtures";

const unitsOf = (plan: ReturnType<typeof buildPlan>, tower = 0) =>
	plan.towers[tower]?.floors.flatMap((floor) =>
		floor.units.map((unit) => unit.name),
	);

describe("buildPlan from floor ranges", () => {
	const teamRequest = () =>
		draftOf([
			{
				ranges: [
					{ first: "2", last: "10", finals: "01, 02" },
					{ first: "11", last: "17", finals: "01" },
				],
			},
		]);

	test("builds the team's tower: 2º to 10º with 01 and 02, 11º to 17º with 01", () => {
		const plan = buildPlan(teamRequest(), identity);

		expect(namesOf(plan, "unit")).toEqual([
			"201",
			"202",
			"301",
			"302",
			"401",
			"402",
			"501",
			"502",
			"601",
			"602",
			"701",
			"702",
			"801",
			"802",
			"901",
			"902",
			"1001",
			"1002",
			"1101",
			"1201",
			"1301",
			"1401",
			"1501",
			"1601",
			"1701",
		]);
		expect(namesOf(plan, "floor")).not.toContain("1º andar");
		expect(namesOf(plan, "floor")).toHaveLength(16);
		expect(plan.towers[0]).toMatchObject({ units: 25, numberedFloors: 16 });
	});

	test("fills every stack between the lowest and the highest typed", () => {
		const plan = buildPlan(
			draftOf([{ first: "1", last: "1", finals: "01, 04" }]),
			identity,
		);

		expect(unitsOf(plan)).toEqual(["101", "102", "103", "104"]);
	});

	test("reads 1, 3 as 01, 03", () => {
		const draft = draftOf([{ first: "1", last: "2", finals: "01, 03" }]);
		const withFinals = (finals: string) => ({
			...draft,
			towers: draft.towers.map((tower) => ({
				...tower,
				ranges: tower.ranges.map((range) => ({ ...range, finals })),
			})),
		});
		const short = buildPlan(withFinals("1, 3"), identity);
		const padded = buildPlan(withFinals("01, 03"), identity);

		expect(short.locations).toEqual(padded.locations);
		expect(unitsOf(short)).toEqual(["101", "102", "103", "201", "202", "203"]);
	});

	test("fills letters from the lowest to the highest typed", () => {
		const plan = buildPlan(
			draftOf([{ first: "2", last: "2", finals: "A, C" }], {
				numbering: "letters",
			}),
			identity,
		);

		expect(unitsOf(plan)).toEqual(["2A", "2B", "2C"]);
	});

	test("starts at the lowest stack typed instead of 01", () => {
		const plan = buildPlan(
			draftOf([{ first: "2", last: "3", finals: "03, 04" }]),
			identity,
		);

		expect(unitsOf(plan)).toEqual(["203", "204", "303", "304"]);
		expect(
			plan.locations
				.filter(({ type }) => type === "unit")
				.map(({ name, position }) => [name, position]),
		).toEqual([
			["203", 0],
			["204", 1],
			["303", 0],
			["304", 1],
		]);
	});

	test("creates the floors of a range without units, with the hall when it is on", () => {
		const plan = buildPlan(
			draftOf([
				{
					hall: true,
					ranges: [
						{ first: "1", last: "2", finals: "01" },
						{ first: "3", last: "3", noUnits: true, finals: "" },
					],
				},
			]),
			identity,
		);

		expect(namesOf(plan, "floor")).toEqual([
			"1º andar",
			"2º andar",
			"3º andar",
		]);
		expect(plan.towers[0]?.floors.at(-1)).toMatchObject({
			label: "3º",
			units: [],
			areas: [{ name: "Hall" }],
		});
		expect(namesOf(plan, "unit")).toEqual(["101", "201"]);
	});

	test.each([
		["a range without finals", [{ first: "2", last: "4", finals: "" }]],
		[
			"two ranges on the 10º",
			[
				{ first: "2", last: "10", finals: "01, 02" },
				{ first: "10", last: "17", finals: "01" },
			],
		],
		["more than 30 stacks", [{ first: "1", last: "2", finals: "01, 31" }]],
		["an incomplete range", [{ first: "2", last: "", finals: "01" }]],
	])(
		"builds nothing for a tower with %s and counts nothing of it",
		(_name, ranges) => {
			const plan = buildPlan(
				draftOf([{ ranges }, { first: "1", last: "1", finals: "01" }], {
					towerAreas: [
						{
							key: "area-8",
							name: "Salão de festas",
							typology: null,
							towers: "all",
						},
					],
				}),
				identity,
			);

			expect(plan.towers[0]).toMatchObject({ state: "invalid", floors: [] });
			expect(namesOf(plan, "tower")).toEqual(["Torre B"]);
			expect(plan.spend).toEqual({
				units: 1,
				floorHalls: 0,
				entranceHalls: 0,
				otherAreas: 1,
			});
			expect(plan.complete).toBe(false);
		},
	);

	test("tells a tower left blank from one left incomplete", () => {
		const plan = buildPlan(
			draftOf([
				{ ranges: [{ first: "", last: "", finals: "" }] },
				{ ranges: [{ first: "2", last: "", finals: "" }] },
			]),
			identity,
		);

		expect(plan.towers.map(({ state }) => state)).toEqual(["blank", "invalid"]);
	});

	test("orders the floors by number whatever the order of the ranges", () => {
		const plan = buildPlan(
			draftOf([
				{
					ground: true,
					ranges: [
						{ first: "3", last: "4", finals: "01" },
						{ first: "1", last: "2", finals: "01, 02" },
					],
				},
			]),
			identity,
		);

		expect(
			plan.locations
				.filter(({ type }) => type === "floor")
				.map(({ name, position }) => [name, position]),
		).toEqual([
			["Térreo", 0],
			["1º andar", 1],
			["2º andar", 2],
			["3º andar", 3],
			["4º andar", 4],
		]);
	});

	test("counts units, floor halls, entrance halls and the other common areas against the reserve", () => {
		const plan = buildPlan(
			draftOf(
				[
					{
						ground: true,
						hall: true,
						ranges: [
							{ first: "2", last: "10", finals: "01, 02" },
							{ first: "11", last: "17", finals: "01" },
						],
					},
					{ ground: true, first: "2", last: "10", finals: "01, 04" },
				],
				{
					projectAreas: [{ key: "area-9", name: "Guarita", typology: null }],
					towerAreas: [
						{
							key: "area-10",
							name: "Salão de festas",
							typology: null,
							towers: "all",
						},
					],
					floorAreas: [
						{
							key: "a",
							tower: "tower-1",
							floor: { kind: "numbered", number: 10 },
							name: "Terraço",
							typology: null,
						},
					],
				},
			),
			identity,
		);

		expect(plan.spend).toEqual({
			units: 61,
			floorHalls: 16,
			entranceHalls: 2,
			otherAreas: 4,
		});
		expect(reserveUsed(plan.spend)).toBe(83);
		expect(reserveUsed(plan.spend)).toBe(
			plan.counts.units + plan.counts.commonAreas,
		);
	});

	test("keys each location by the tower, the floor number and the stack position", () => {
		const draft = teamRequest();
		const plan = buildPlan(draft, identity);
		const reordered = buildPlan(
			{
				...draft,
				towers: draft.towers.map((tower) => ({
					...tower,
					ranges: [...tower.ranges].reverse(),
				})),
			},
			identity,
		);

		expect(plan.locations.find(({ name }) => name === "1002")?.id).toBe(
			"tower:tower-0:floor:10:unit:2",
		);
		expect(reordered.locations).toEqual(plan.locations);
	});
});
