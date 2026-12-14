import { buildPlan, reserveUsed } from "./buildPlan";
import { draftOf, identity, namesOf } from "./buildPlanFixtures";

describe("buildPlan with basements", () => {
	test("stores basements deepest first, below the ground floor and the numbered floors", () => {
		const plan = buildPlan(
			draftOf([{ ground: true, basements: 2, last: "1" }]),
			identity,
		);

		expect(namesOf(plan, "floor")).toEqual([
			"Subsolo 2",
			"Subsolo 1",
			"Térreo",
			"1º andar",
		]);
		const positions = plan.locations
			.filter((location) => location.type === "floor")
			.map((location) => location.position);
		expect(positions).toEqual([0, 1, 2, 3]);
	});

	test("calls a lone basement Subsolo", () => {
		const plan = buildPlan(draftOf([{ basements: 1, last: "1" }]), identity);

		expect(namesOf(plan, "floor")).toEqual(["Subsolo", "1º andar"]);
	});

	test("a basement is born empty and does not touch the reserve", () => {
		const without = buildPlan(draftOf([{ last: "1" }]), identity);
		const plan = buildPlan(draftOf([{ basements: 3, last: "1" }]), identity);

		expect(reserveUsed(plan.spend)).toBe(reserveUsed(without.spend));
		expect(namesOf(plan, "common_area")).toEqual([]);
		expect(plan.towers[0]?.floors.slice(0, 3)).toMatchObject([
			{ label: "Subsolo 3", units: [], areas: [] },
			{ label: "Subsolo 2", units: [], areas: [] },
			{ label: "Subsolo 1", units: [], areas: [] },
		]);
	});

	test("an area put in a basement lives on that floor and spends 1 of the reserve", () => {
		const plan = buildPlan(
			draftOf([{ basements: 2, last: "1" }], {
				floorAreas: [
					{
						key: "garage",
						tower: "tower-0",
						floor: { kind: "basement", depth: 2 },
						name: "Garagem",
						typology: null,
					},
				],
			}),
			identity,
		);

		const garage = plan.locations.find(({ name }) => name === "Garagem");
		const parent = plan.locations.find(({ id }) => id === garage?.parentId);
		expect(parent).toMatchObject({ name: "Subsolo 2", type: "floor" });
		expect(plan.spend.otherAreas).toBe(1);
		expect(plan.towers[0]?.floors[0]?.areas.map(({ name }) => name)).toEqual([
			"Garagem",
		]);
	});

	test("an area in a basement the tower no longer has is not planned", () => {
		const plan = buildPlan(
			draftOf([{ basements: 1, last: "1" }], {
				floorAreas: [
					{
						key: "garage",
						tower: "tower-0",
						floor: { kind: "basement", depth: 2 },
						name: "Garagem",
						typology: null,
					},
				],
			}),
			identity,
		);

		expect(namesOf(plan, "common_area")).toEqual([]);
	});
});
