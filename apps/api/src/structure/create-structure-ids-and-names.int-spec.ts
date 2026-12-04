import { randomUUID } from "node:crypto";
import {
	LOCATION_ID_TAKEN,
	LOCATION_NAME_TAKEN,
	LOCATION_PARENT_INVALID,
} from "@bluprint/shared";
import {
	manager,
	newProject,
	entry,
	building,
	create,
	countLocations,
	readStructure,
	problemOf,
	useCreateStructureWorld,
} from "../../test/create-structure-support";

useCreateStructureWorld();

describe("POST /api/projects/:id/structure", () => {
	it("refuses an id that belongs to another project", async () => {
		const projectId = await newProject(100);
		const otherId = await newProject(100);
		const { locations } = building();
		await create(manager, otherId, locations);
		const taken = locations[2]!;
		const request = [
			entry(null, "tower", "Torre Nova"),
			{ ...taken, parentId: null, type: "tower" as const, name: "Outra" },
		];

		const res = await create(manager, projectId, request);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(LOCATION_ID_TAKEN);
		expect(await countLocations(projectId)).toBe(0);
	});

	it("refuses an id of this project reused as another kind or under another parent", async () => {
		const projectId = await newProject(100);
		const { tower, locations } = building({ floors: 2, unitsPerFloor: 1 });
		await create(manager, projectId, locations);
		const floor = locations[1]!;
		const otherFloor = locations[3]!;

		const asOtherKind = await create(manager, projectId, [
			{ ...floor, type: "common_area" },
		]);
		const underOtherParent = await create(manager, projectId, [
			tower,
			otherFloor,
			{ ...locations[2]!, parentId: otherFloor.id },
		]);

		expect(asOtherKind.status).toBe(409);
		expect(problemOf(asOtherKind.body).code).toBe(LOCATION_ID_TAKEN);
		expect(underOtherParent.status).toBe(409);
		expect(problemOf(underOtherParent.body).code).toBe(LOCATION_ID_TAKEN);
	});

	it.each([
		["case", "torre a"],
		["repeated spaces", "Torre    A"],
		["the ends", "  Torre A "],
	])("refuses a tower name that differs only by %s", async (_label, name) => {
		const projectId = await newProject(100);
		await create(manager, projectId, [entry(null, "tower", "Torre A")]);

		const res = await create(manager, projectId, [entry(null, "tower", name)]);

		expect(res.status).toBe(409);
		const problem = problemOf(res.body);
		expect(problem.code).toBe(LOCATION_NAME_TAKEN);
		expect(problem.names).toEqual([name.trim()]);
		expect(await countLocations(projectId)).toBe(1);
	});

	it("lets a name that differs by an accent through", async () => {
		const projectId = await newProject(100);
		const tower = entry(null, "tower", "Torre A");
		await create(manager, projectId, [
			tower,
			entry(tower.id, "floor", "Térreo"),
		]);

		const res = await create(manager, projectId, [
			entry(tower.id, "floor", "Terreo", 1),
		]);

		expect(res.status).toBe(201);
	});

	it("refuses two units of one tower with the same name even on different floors", async () => {
		const projectId = await newProject(100);
		const tower = entry(null, "tower", "Torre A");
		const first = entry(tower.id, "floor", "1º andar");
		const second = entry(tower.id, "floor", "2º andar", 1);

		const res = await create(manager, projectId, [
			tower,
			first,
			second,
			entry(first.id, "unit", "101"),
			entry(second.id, "unit", "101"),
		]);

		expect(res.status).toBe(409);
		const problem = problemOf(res.body);
		expect(problem.code).toBe(LOCATION_NAME_TAKEN);
		expect(problem.names).toEqual(["101"]);
		expect(await countLocations(projectId)).toBe(0);
	});

	it("lets two towers each have their own 101 and their own floors", async () => {
		const projectId = await newProject(100);
		const a = building({ towerName: "Torre A", floors: 1, unitsPerFloor: 1 });
		const b = building({ towerName: "Torre B", floors: 1, unitsPerFloor: 1 });

		const res = await create(manager, projectId, [
			...a.locations,
			...b.locations,
		]);

		expect(res.status).toBe(201);
		expect(res.body).toEqual({
			counts: { towers: 2, floors: 2, units: 2, commonAreas: 0 },
		});
	});

	it("refuses a unit name already used in the tower by an earlier request", async () => {
		const projectId = await newProject(100);
		const { tower, locations } = building({ floors: 1, unitsPerFloor: 1 });
		await create(manager, projectId, locations);
		const second = entry(tower.id, "floor", "2º andar", 1);

		const res = await create(manager, projectId, [
			second,
			entry(second.id, "unit", " 101 "),
		]);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(LOCATION_NAME_TAKEN);
		expect(problemOf(res.body).names).toEqual(["101"]);
	});

	it("refuses two common areas with one name under the same parent", async () => {
		const projectId = await newProject(100);

		const res = await create(manager, projectId, [
			entry(null, "common_area", "Guarita"),
			entry(null, "common_area", "guarita", 1),
		]);

		expect(res.status).toBe(409);
		expect(problemOf(res.body).code).toBe(LOCATION_NAME_TAKEN);
	});

	it("lets a tower and a common area of the project share a name", async () => {
		const projectId = await newProject(100);

		const res = await create(manager, projectId, [
			entry(null, "tower", "Bloco"),
			entry(null, "common_area", "Bloco"),
		]);

		expect(res.status).toBe(201);
	});

	it.each([
		["a unit straight under a tower", "tower", "unit"],
		["a floor under a floor", "floor", "floor"],
		["a tower under a tower", "tower", "tower"],
	] as const)("refuses %s", async (_label, parentType, type) => {
		const projectId = await newProject(100);
		const tower = entry(null, "tower", "Torre A");
		const floor = entry(tower.id, "floor", "1º andar");
		const parent = parentType === "tower" ? tower : floor;

		const res = await create(manager, projectId, [
			tower,
			floor,
			entry(parent.id, type, "X"),
		]);

		expect(res.status).toBe(400);
		expect(problemOf(res.body).code).toBe(LOCATION_PARENT_INVALID);
		expect(await countLocations(projectId)).toBe(0);
	});

	it("refuses a parent that does not exist, that comes later or that is another project's", async () => {
		const projectId = await newProject(100);
		const otherId = await newProject(100);
		const foreign = entry(null, "tower", "Torre A");
		await create(manager, otherId, [foreign]);
		const tower = entry(null, "tower", "Torre B");
		const floor = entry(tower.id, "floor", "1º andar");

		const unknown = await create(manager, projectId, [
			entry(randomUUID(), "floor", "1º andar"),
		]);
		const later = await create(manager, projectId, [floor, tower]);
		const another = await create(manager, projectId, [
			entry(foreign.id, "floor", "1º andar"),
		]);

		for (const res of [unknown, later, another]) {
			expect(res.status).toBe(400);
			expect(problemOf(res.body).code).toBe(LOCATION_PARENT_INVALID);
		}
		expect(await countLocations(projectId)).toBe(0);
	});

	describe("the project's reservation", () => {
		it("never lets simultaneous requests repeat a name", async () => {
			const projectId = await newProject(50);

			const answers = await Promise.all(
				Array.from({ length: 4 }, () =>
					create(
						manager,
						projectId,
						building({ floors: 1, unitsPerFloor: 1 }).locations,
					),
				),
			);

			expect(answers.filter((res) => res.status === 201)).toHaveLength(1);
			const refused = answers.filter((res) => res.status === 409);
			expect(refused).toHaveLength(3);
			for (const res of refused) {
				expect(problemOf(res.body).code).toBe(LOCATION_NAME_TAKEN);
			}
			expect((await readStructure(projectId)).counts.towers).toBe(1);
		});
	});
});
