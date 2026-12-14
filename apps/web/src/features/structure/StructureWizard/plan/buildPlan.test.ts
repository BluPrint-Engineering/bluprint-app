import { buildPlan } from "./buildPlan";
import { draftOf, identity, namesOf } from "./buildPlanFixtures";

describe("buildPlan", () => {
	test("names a single tower Torre A whatever the draft says", () => {
		const plan = buildPlan(draftOf([{ name: "Qualquer" }]), identity);

		expect(namesOf(plan, "tower")).toEqual(["Torre A"]);
		expect(plan.towers[0]?.name).toBe("Torre A");
	});

	test("names several towers as typed", () => {
		const plan = buildPlan(
			draftOf([{ name: "Norte" }, { name: " Sul " }]),
			identity,
		);

		expect(namesOf(plan, "tower")).toEqual(["Norte", "Sul"]);
	});

	test("names floors and numbers units by floor and stack", () => {
		const plan = buildPlan(
			draftOf([{ first: "9", last: "10", finals: "01, 03" }]),
			identity,
		);

		expect(namesOf(plan, "floor")).toEqual(["9º andar", "10º andar"]);
		expect(namesOf(plan, "unit")).toEqual([
			"901",
			"902",
			"903",
			"1001",
			"1002",
			"1003",
		]);
	});

	test("numbers units with letters", () => {
		const plan = buildPlan(
			draftOf([{ first: "1", last: "2", finals: "A, B" }], {
				numbering: "letters",
			}),
			identity,
		);

		expect(namesOf(plan, "unit")).toEqual(["1A", "1B", "2A", "2B"]);
	});

	test("puts a ground floor with an entrance hall below the first floor", () => {
		const plan = buildPlan(draftOf([{ ground: true }]), identity);

		expect(namesOf(plan, "floor")).toEqual([
			"Térreo",
			"1º andar",
			"2º andar",
			"3º andar",
		]);
		expect(plan.towers[0]?.floors[0]).toMatchObject({
			label: "Térreo",
			units: [],
			areas: [{ name: "Hall de entrada" }],
		});
		const ground = plan.locations.find(
			(location) => location.name === "Térreo",
		);
		const entrance = plan.locations.find(
			(location) => location.name === "Hall de entrada",
		);
		expect(entrance?.parentId).toBe(ground?.id);
		expect(ground?.position).toBe(0);
	});

	test("puts a hall on every numbered floor but not twice on the ground floor", () => {
		const plan = buildPlan(draftOf([{ ground: true, hall: true }]), identity);

		expect(namesOf(plan, "common_area")).toEqual([
			"Hall de entrada",
			"Hall",
			"Hall",
			"Hall",
		]);
	});

	test("adds the areas of the project, of each tower and of one floor", () => {
		const plan = buildPlan(
			draftOf([{ last: "2" }, { last: "2" }], {
				projectAreas: [{ key: "area-1", name: "Guarita", typology: null }],
				towerAreas: [
					{
						key: "area-2",
						name: "Salão de festas",
						typology: null,
						towers: "all",
					},
				],
				floorAreas: [
					{
						key: "a",
						tower: "tower-1",
						floor: { kind: "numbered", number: 2 },
						name: "Terraço",
						typology: null,
					},
				],
			}),
			identity,
		);

		const areas = plan.locations.filter(
			(location) => location.type === "common_area",
		);
		expect(areas.map((area) => area.name).sort()).toEqual([
			"Guarita",
			"Salão de festas",
			"Salão de festas",
			"Terraço",
		]);
		const terrace = areas.find((area) => area.name === "Terraço");
		const floor = plan.locations.find(
			(location) => location.id === terrace?.parentId,
		);
		expect(floor).toMatchObject({ name: "2º andar", type: "floor" });
		expect(
			plan.locations.find((location) => location.id === floor?.parentId)?.name,
		).toBe("Torre B");
		expect(
			plan.towers[1]?.floors.at(-1)?.areas.map((area) => area.name),
		).toEqual(["Terraço"]);
	});

	test("drops the areas of each tower when there is a single tower", () => {
		const plan = buildPlan(
			draftOf([{}], {
				towerAreas: [
					{
						key: "area-3",
						name: "Salão de festas",
						typology: null,
						towers: "all",
					},
				],
			}),
			identity,
		);

		expect(namesOf(plan, "common_area")).toEqual([]);
	});

	test("puts a one-floor area on the ground floor", () => {
		const plan = buildPlan(
			draftOf([{ ground: true, hall: false, last: "1", finals: "01" }], {
				floorAreas: [
					{
						key: "party",
						tower: "tower-0",
						floor: { kind: "ground" },
						name: "Salão de festas",
						typology: null,
					},
				],
			}),
			identity,
		);

		const area = plan.locations.find(
			(location) => location.name === "Salão de festas",
		);
		const floor = plan.locations.find(
			(location) => location.id === area?.parentId,
		);
		expect(floor).toMatchObject({ name: "Térreo", type: "floor" });
		expect(plan.towers[0]?.floors[0]?.areas.map((item) => item.name)).toEqual([
			"Hall de entrada",
			"Salão de festas",
		]);
	});

	test("creates a tower area only on the towers it covers, including a later tower when it covers all", () => {
		const chosen = buildPlan(
			draftOf(
				[
					{ last: "1", finals: "01" },
					{ last: "1", finals: "01" },
				],
				{
					towerAreas: [
						{
							key: "salao",
							name: "Salão de festas",
							typology: null,
							towers: ["tower-0"],
						},
						{
							key: "academia",
							name: "Academia",
							typology: null,
							towers: ["tower-1"],
						},
					],
				},
			),
			identity,
		);
		expect(
			chosen.towers.map((tower) => tower.areas.map((area) => area.name)),
		).toEqual([["Salão de festas"], ["Academia"]]);
		expect(chosen.spend.otherAreas).toBe(2);

		const followed = buildPlan(
			draftOf(
				[
					{ last: "1", finals: "01" },
					{ last: "1", finals: "01" },
					{ last: "1", finals: "01" },
				],
				{
					towerAreas: [
						{
							key: "salao",
							name: "Salão de festas",
							typology: null,
							towers: "all",
						},
					],
				},
			),
			identity,
		);
		expect(
			followed.towers.map((tower) => tower.areas.map((area) => area.name)),
		).toEqual([["Salão de festas"], ["Salão de festas"], ["Salão de festas"]]);
		expect(followed.spend.otherAreas).toBe(3);

		const none = buildPlan(
			draftOf(
				[
					{ last: "1", finals: "01" },
					{ last: "1", finals: "01" },
				],
				{
					towerAreas: [
						{
							key: "salao",
							name: "Salão de festas",
							typology: null,
							towers: [],
						},
					],
				},
			),
			identity,
		);
		expect(none.towers.every((tower) => tower.areas.length === 0)).toBe(true);
		expect(none.spend.otherAreas).toBe(0);
	});

	test("ignores a floor area whose tower or floor is not in the plan", () => {
		const plan = buildPlan(
			draftOf([{ last: "2" }], {
				floorAreas: [
					{
						key: "a",
						tower: "tower-3",
						floor: { kind: "numbered", number: 1 },
						name: "Fantasma",
						typology: null,
					},
					{
						key: "b",
						tower: "tower-0",
						floor: { kind: "numbered", number: 9 },
						name: "Longe",
						typology: null,
					},
				],
			}),
			identity,
		);

		expect(namesOf(plan, "common_area")).toEqual([]);
	});

	test("lists a parent before its children and keeps positions per parent", () => {
		const plan = buildPlan(
			draftOf([{ ground: true, hall: true }], {
				projectAreas: [{ key: "area-4", name: "Guarita", typology: null }],
			}),
			identity,
		);

		const seen = new Set<string>();
		for (const location of plan.locations) {
			if (location.parentId !== null)
				expect(seen.has(location.parentId)).toBe(true);
			seen.add(location.id);
		}
		const floor = plan.locations.find(
			(location) => location.name === "1º andar",
		);
		const children = plan.locations
			.filter((location) => location.parentId === floor?.id)
			.map((location) => [location.name, location.position]);
		expect(children).toEqual([
			["101", 0],
			["102", 1],
			["Hall", 2],
		]);
		const roots = plan.locations
			.filter((location) => location.parentId === null)
			.map((location) => [location.name, location.position]);
		expect(roots).toEqual([
			["Torre A", 0],
			["Guarita", 1],
		]);
	});

	test("counts towers, floors, units and common areas", () => {
		const plan = buildPlan(
			draftOf(
				[
					{ ground: true, hall: true },
					{ ground: true, hall: true },
				],
				{
					projectAreas: [{ key: "area-5", name: "Guarita", typology: null }],
					towerAreas: [
						{
							key: "area-6",
							name: "Salão de festas",
							typology: null,
							towers: "all",
						},
					],
				},
			),
			identity,
		);

		expect(plan.counts).toEqual({
			towers: 2,
			floors: 8,
			units: 12,
			commonAreas: 11,
		});
		expect(plan.locations).toHaveLength(2 + 8 + 12 + 11);
	});

	test("leaves out a tower whose fields are not valid yet", () => {
		const plan = buildPlan(draftOf([{}, { last: "" }]), identity);

		expect(plan.towers.map((tower) => tower.state)).toEqual([
			"valid",
			"invalid",
		]);
		expect(namesOf(plan, "tower")).toEqual(["Torre A"]);
		expect(plan.complete).toBe(false);
	});

	test("asks for one id per location and reuses the same id for the same key", () => {
		const ids = new Map<string, string>();
		let next = 0;
		const idFor = (key: string) => {
			let id = ids.get(key);
			if (!id) {
				id = `id-${next++}`;
				ids.set(key, id);
			}
			return id;
		};

		const draft = draftOf([{ hall: true }]);
		const first = buildPlan(draft, idFor);
		const again = buildPlan(draft, idFor);

		expect(again.locations).toEqual(first.locations);
		expect(again.typologies).toEqual(first.typologies);
		expect(new Set(first.locations.map((location) => location.id)).size).toBe(
			first.locations.length,
		);
	});
});
