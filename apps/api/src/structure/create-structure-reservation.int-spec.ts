import { LOCATION_NAME_TAKEN, NO_UNITS_LEFT } from "@bluprint/shared";
import {
	manager,
	structurePath,
	newProject,
	entry,
	building,
	create,
	readStructure,
	readBalance,
	countLocations,
	problemOf,
	useCreateStructureWorld,
} from "../../test/create-structure-support";

useCreateStructureWorld();

describe("POST /api/projects/:id/structure", () => {
	describe("the project's reservation", () => {
		it("refuses units beyond what remains and creates nothing", async () => {
			const projectId = await newProject(3);
			const { locations } = building({ floors: 2, unitsPerFloor: 2 });

			const res = await create(manager, projectId, locations);

			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({
				code: NO_UNITS_LEFT,
				requested: 4,
				available: 3,
			});
			expect(await countLocations(projectId)).toBe(0);
		});

		it("counts the units already in the project", async () => {
			const projectId = await newProject(5);
			await create(
				manager,
				projectId,
				building({ floors: 1, unitsPerFloor: 3 }).locations,
			);

			const res = await create(
				manager,
				projectId,
				building({ towerName: "Torre B", floors: 1, unitsPerFloor: 3 })
					.locations,
			);

			expect(res.status).toBe(409);
			expect(problemOf(res.body).code).toBe(NO_UNITS_LEFT);
			expect(res.body).toMatchObject({ requested: 3, available: 2 });
		});

		it("takes exactly what remains and then refuses one more", async () => {
			const projectId = await newProject(3);
			const { tower, locations } = building({ floors: 1, unitsPerFloor: 3 });
			const floor = locations[1]!;

			const fits = await create(manager, projectId, locations);
			const one = await create(manager, projectId, [
				entry(floor.id, "unit", "199", 9),
			]);

			expect(fits.status).toBe(201);
			expect(one.status).toBe(409);
			expect(problemOf(one.body).code).toBe(NO_UNITS_LEFT);
			expect(one.body).toMatchObject({ requested: 1, available: 0 });
			expect(tower.id).toBeDefined();
		});

		it("does not charge for towers or floors", async () => {
			const projectId = await newProject(0);
			const tower = entry(null, "tower", "Torre A");

			const res = await create(manager, projectId, [
				tower,
				entry(tower.id, "floor", "1º andar"),
			]);

			expect(res.status).toBe(201);
		});

		describe("with common areas", () => {
			async function projectWithEightUsed() {
				const projectId = await newProject(10);
				const built = building({ floors: 2, unitsPerFloor: 4 });
				expect((await create(manager, projectId, built.locations)).status).toBe(
					201,
				);
				return { projectId, ...built };
			}

			it("charges a common area like a unit and creates nothing when the request does not fit", async () => {
				const { projectId } = await projectWithEightUsed();
				const tower = entry(null, "tower", "Torre B");
				const floor = entry(tower.id, "floor", "1º andar");

				const res = await create(manager, projectId, [
					tower,
					floor,
					entry(floor.id, "unit", "101"),
					entry(floor.id, "unit", "102", 1),
					entry(tower.id, "common_area", "Hall", 1),
				]);

				expect(res.status).toBe(409);
				expect(res.body).toMatchObject({
					code: NO_UNITS_LEFT,
					requested: 3,
					available: 2,
				});
				expect((await readStructure(projectId)).counts).toEqual({
					towers: 1,
					floors: 2,
					units: 8,
					commonAreas: 0,
				});
				expect(await readBalance(projectId)).toEqual({
					reserved: 10,
					used: 8,
					remaining: 2,
				});
			});

			it("charges the repeated request once", async () => {
				const { projectId, locations } = await projectWithEightUsed();
				const floor = locations[1]!;
				const twoUnits = [
					entry(floor.id, "unit", "105", 4),
					entry(floor.id, "unit", "106", 5),
				];

				const first = await create(manager, projectId, twoUnits);
				const again = await create(manager, projectId, twoUnits);

				expect(first.status).toBe(201);
				expect(again.status).toBe(201);
				expect(await readBalance(projectId)).toEqual({
					reserved: 10,
					used: 10,
					remaining: 0,
				});
			});

			it("refuses a common area when the reservation is full and takes it once a unit is removed", async () => {
				const { projectId, tower, locations } = await projectWithEightUsed();
				const floor = locations[1]!;
				await create(manager, projectId, [
					entry(floor.id, "unit", "105", 4),
					entry(floor.id, "unit", "106", 5),
				]);
				const hall = entry(tower.id, "common_area", "Hall", 2);

				const full = await create(manager, projectId, [hall]);
				const removed = await manager.agent.delete(
					`/api/projects/${projectId}/locations/${locations[2]!.id}`,
				);
				const usedAfterRemoval = (await readBalance(projectId)).used;
				const fits = await create(manager, projectId, [hall]);

				expect(full.status).toBe(409);
				expect(full.body).toMatchObject({
					code: NO_UNITS_LEFT,
					requested: 1,
					available: 0,
				});
				expect(removed.status).toBe(200);
				expect(usedAfterRemoval).toBe(9);
				expect(fits.status).toBe(201);
				expect(await readBalance(projectId)).toEqual({
					reserved: 10,
					used: 10,
					remaining: 0,
				});
			});

			it("lets exactly one of two simultaneous common areas take the last unit", async () => {
				const projectId = await newProject(1);

				const answers = await Promise.all([
					create(manager, projectId, [entry(null, "common_area", "Guarita")]),
					create(manager, projectId, [entry(null, "common_area", "Portaria")]),
				]);

				expect(answers.map((res) => res.status).sort()).toEqual([201, 409]);
				expect((await readStructure(projectId)).counts.commonAreas).toBe(1);
			});

			it("charges the common areas of a copy", async () => {
				const projectId = await newProject(5);
				const tower = entry(null, "tower", "Torre A");
				const floor = entry(tower.id, "floor", "1º andar");
				expect(
					(
						await create(manager, projectId, [
							tower,
							floor,
							entry(floor.id, "unit", "101"),
							entry(floor.id, "unit", "102", 1),
							entry(floor.id, "common_area", "Hall", 2),
						])
					).status,
				).toBe(201);
				const copy = entry(tower.id, "floor", "2º andar", 1);

				const res = await manager.agent.post(structurePath(projectId)).send({
					copy: true,
					locations: [
						copy,
						entry(copy.id, "unit", "201"),
						entry(copy.id, "unit", "202", 1),
						entry(copy.id, "common_area", "Hall", 2),
					],
				});

				expect(res.status).toBe(409);
				expect(res.body).toMatchObject({
					code: NO_UNITS_LEFT,
					requested: 3,
					available: 2,
				});
			});
		});

		it("never lets simultaneous requests pass the reservation", async () => {
			const projectId = await newProject(5);
			const requests = Array.from({ length: 4 }, (_, i) =>
				create(
					manager,
					projectId,
					building({ towerName: `Torre ${i}`, floors: 1, unitsPerFloor: 2 })
						.locations,
				),
			);

			const answers = await Promise.all(requests);

			const created = answers.filter((res) => res.status === 201);
			const refused = answers.filter((res) => res.status === 409);
			expect(created).toHaveLength(2);
			expect(refused).toHaveLength(2);
			for (const res of refused) {
				expect(problemOf(res.body).code).toBe(NO_UNITS_LEFT);
			}
			expect((await readStructure(projectId)).counts.units).toBe(4);
		});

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

		it("answers simultaneous copies of one request with the same 201", async () => {
			const projectId = await newProject(6);
			const { locations } = building({ floors: 1, unitsPerFloor: 3 });

			const answers = await Promise.all(
				Array.from({ length: 3 }, () => create(manager, projectId, locations)),
			);

			for (const res of answers) expect(res.status).toBe(201);
			expect(await countLocations(projectId)).toBe(locations.length);
		});
	});
});
