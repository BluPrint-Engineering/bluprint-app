import { randomUUID } from "node:crypto";
import { PROJECT_DELIVERED, PROJECT_NOT_FOUND } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { project } from "../db/schema";
import { location } from "./location.entity";
import {
	server,
	db,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	structurePath,
	newProject,
	entry,
	building,
	create,
	readStructure,
	countLocations,
	problemOf,
	validationErrorsOf,
	refusedBy,
	refusedByLimit,
	useCreateStructureWorld,
} from "../../test/create-structure-support";

useCreateStructureWorld();

describe("POST /api/projects/:id/structure", () => {
	it("creates every location of the request and answers what it describes", async () => {
		const projectId = await newProject(100);
		const { tower, locations } = building({ floors: 3, unitsPerFloor: 4 });
		const hall = entry(tower.id, "common_area", "Salão de festas", 3);
		const guarita = entry(null, "common_area", "Guarita", 1);

		const res = await create(manager, projectId, [...locations, hall, guarita]);

		expect(res.status).toBe(201);
		expect(res.body).toEqual({
			counts: { towers: 1, floors: 3, units: 12, commonAreas: 2 },
		});
		const structure = await readStructure(projectId);
		expect(structure.counts).toEqual({
			towers: 1,
			floors: 3,
			units: 12,
			commonAreas: 2,
		});
		expect(structure.towers[0]!.name).toBe("Torre A");
		expect(structure.towers[0]!.floors.map((floor) => floor.name)).toEqual([
			"1º andar",
			"2º andar",
			"3º andar",
		]);
		expect(structure.towers[0]!.floors.map((floor) => floor.position)).toEqual([
			0, 1, 2,
		]);
		expect(
			structure.towers[0]!.floors[1]!.units.map((unit) => unit.name),
		).toEqual(["201", "202", "203", "204"]);
		expect(structure.towers[0]!.commonAreas.map((area) => area.name)).toEqual([
			"Salão de festas",
		]);
		expect(structure.commonAreas.map((area) => area.name)).toEqual(["Guarita"]);
	});

	it("places floors asked for below and between the ones a tower has, through a gap a removal left", async () => {
		const projectId = await newProject(40);
		const tower = entry(null, "tower", "Torre A");
		const ground = entry(tower.id, "floor", "Térreo", 0);
		const second = entry(tower.id, "floor", "2º andar", 1);
		const third = entry(tower.id, "floor", "3º andar", 2);
		const fourth = entry(tower.id, "floor", "4º andar", 3);
		const fifth = entry(tower.id, "floor", "5º andar", 4);
		const sixth = entry(tower.id, "floor", "6º andar", 5);
		const seventh = entry(tower.id, "floor", "7º andar", 6);
		const ninth = entry(tower.id, "floor", "9º andar", 7);
		const tenth = entry(tower.id, "floor", "10º andar", 8);
		const cover = entry(tower.id, "floor", "Cobertura", 9);
		const created = await create(admin, projectId, [
			tower,
			ground,
			second,
			third,
			fourth,
			fifth,
			sixth,
			seventh,
			ninth,
			tenth,
			cover,
		]);
		expect(created.status).toBe(201);

		const removed = await admin.agent.delete(
			`/api/projects/${projectId}/locations/${fourth.id}`,
		);
		expect(removed.status).toBe(200);
		const gapped = await readStructure(projectId);
		expect(
			gapped.towers[0]!.floors.map((floor) => [floor.name, floor.position]),
		).toEqual([
			["Térreo", 0],
			["2º andar", 1],
			["3º andar", 2],
			["5º andar", 4],
			["6º andar", 5],
			["7º andar", 6],
			["9º andar", 7],
			["10º andar", 8],
			["Cobertura", 9],
		]);

		const first = entry(tower.id, "floor", "1º andar", 1);
		const eighth = entry(tower.id, "floor", "8º andar", 8);
		const added = await create(admin, projectId, [eighth, first]);
		expect(added.status).toBe(201);

		const structure = await readStructure(projectId);
		expect(structure.towers[0]!.floors.map((floor) => floor.name)).toEqual([
			"Térreo",
			"1º andar",
			"2º andar",
			"3º andar",
			"5º andar",
			"6º andar",
			"7º andar",
			"8º andar",
			"9º andar",
			"10º andar",
			"Cobertura",
		]);
	});

	it("keeps the Cobertura last when one request fills a removal's hole and adds a floor above", async () => {
		const projectId = await newProject(40);
		const tower = entry(null, "tower", "Torre A");
		const numbered = Array.from({ length: 10 }, (_, index) =>
			entry(tower.id, "floor", `${index + 1}º andar`, index + 1),
		);
		const created = await create(admin, projectId, [
			tower,
			entry(tower.id, "floor", "Térreo", 0),
			...numbered,
			entry(tower.id, "floor", "Cobertura", 11),
		]);
		expect(created.status).toBe(201);

		const removed = await admin.agent.delete(
			`/api/projects/${projectId}/locations/${numbered[3]!.id}`,
		);
		expect(removed.status).toBe(200);

		const added = await create(admin, projectId, [
			entry(tower.id, "floor", "4º andar", 5),
			entry(tower.id, "floor", "11º andar", 12),
		]);
		expect(added.status).toBe(201);

		const structure = await readStructure(projectId);
		expect(structure.towers[0]!.floors.map((floor) => floor.name)).toEqual([
			"Térreo",
			"1º andar",
			"2º andar",
			"3º andar",
			"4º andar",
			"5º andar",
			"6º andar",
			"7º andar",
			"8º andar",
			"9º andar",
			"10º andar",
			"11º andar",
			"Cobertura",
		]);
	});

	it("stores trimmed names and no typology", async () => {
		const projectId = await newProject(10);
		const tower = entry(null, "tower", "  Torre   A  ");
		const floor = entry(tower.id, "floor", "1º andar");
		const unit = entry(floor.id, "unit", "101");

		const res = await create(manager, projectId, [tower, floor, unit]);

		expect(res.status).toBe(201);
		const rows = await db
			.select()
			.from(location)
			.where(eq(location.projectId, projectId));
		expect(rows.find((row) => row.type === "tower")!.name).toBe("Torre   A");
		expect(rows.find((row) => row.type === "unit")!.typologyId).toBeNull();
	});

	it("answers the same and creates nothing when the request is sent again", async () => {
		const projectId = await newProject(100);
		const { locations } = building({ floors: 2, unitsPerFloor: 3 });

		const first = await create(manager, projectId, locations);
		const second = await create(manager, projectId, locations);

		expect(first.status).toBe(201);
		expect(second.status).toBe(201);
		expect(second.body).toEqual(first.body);
		expect(await countLocations(projectId)).toBe(locations.length);
	});

	it("adds only the new locations when a resend carries more", async () => {
		const projectId = await newProject(100);
		const { tower, locations } = building({ floors: 1, unitsPerFloor: 2 });
		await create(manager, projectId, locations);
		const extra = entry(tower.id, "floor", "2º andar", 1);

		const res = await create(manager, projectId, [...locations, extra]);

		expect(res.status).toBe(201);
		expect(await countLocations(projectId)).toBe(locations.length + 1);
	});

	it("answers a resend after the last unit is spent with the same 201", async () => {
		const projectId = await newProject(4);
		const { locations } = building({ floors: 2, unitsPerFloor: 2 });

		const first = await create(manager, projectId, locations);
		const again = await create(manager, projectId, locations);

		expect(first.status).toBe(201);
		expect(again.status).toBe(201);
		expect(again.body).toEqual(first.body);
	});

	it("refuses a floor with more than 30 units, a repeated id and an empty request", async () => {
		const projectId = await newProject(100);
		const tower = entry(null, "tower", "Torre A");
		const floor = entry(tower.id, "floor", "1º andar");
		const units = Array.from({ length: 31 }, (_, i) =>
			entry(floor.id, "unit", `1${String(i + 1).padStart(2, "0")}`, i),
		);

		const crowded = await create(manager, projectId, [tower, floor, ...units]);
		const repeated = await create(manager, projectId, [tower, tower]);
		const empty = await create(manager, projectId, []);

		expect(validationErrorsOf(crowded)).toEqual([
			refusedBy(
				"/body/locations/32/parentId",
				"A floor takes at most 30 units per request.",
			),
		]);
		expect(validationErrorsOf(repeated)).toEqual([
			refusedBy(
				"/body/locations/1/id",
				"Two locations in the request share an id.",
			),
		]);
		expect(validationErrorsOf(empty)).toEqual([
			refusedByLimit("/body/locations", "TOO_SMALL"),
		]);
	});

	it("takes 30 units on a floor and refuses more than 5000 locations", async () => {
		const projectId = await newProject(100);
		const tower = entry(null, "tower", "Torre A");
		const floor = entry(tower.id, "floor", "1º andar");
		const units = Array.from({ length: 30 }, (_, i) =>
			entry(floor.id, "unit", `1${String(i + 1).padStart(2, "0")}`, i),
		);
		const tooMany = Array.from({ length: 5001 }, (_, i) =>
			entry(null, "common_area", `Área ${i}`, i),
		);

		const full = await create(manager, projectId, [tower, floor, ...units]);
		const over = await create(manager, projectId, tooMany);

		expect(full.status).toBe(201);
		expect(validationErrorsOf(over)).toEqual([
			refusedByLimit("/body/locations", "TOO_BIG"),
		]);
	});

	it("takes a request of 1001 locations", async () => {
		const projectId = await newProject(1001);
		const areas = Array.from({ length: 1001 }, (_, i) =>
			entry(null, "common_area", `Área ${i}`, i),
		);

		const res = await create(manager, projectId, areas);

		expect(res.status).toBe(201);
		expect(await countLocations(projectId)).toBe(1001);
	});

	describe("who may write", () => {
		it.each([
			["the admin of the organization", () => admin],
			["a manager of the project", () => manager],
			["an assistant of the project", () => assistant],
		])("lets %s create", async (_label, who) => {
			const projectId = await newProject(10);

			const res = await create(who(), projectId, building().locations);

			expect(res.status).toBe(201);
		});

		it("answers 404 PROJECT_NOT_FOUND to someone without a membership on the project", async () => {
			const projectId = await newProject(10);

			const res = await create(unlinked, projectId, building().locations);

			expect(res.status).toBe(404);
			expect(problemOf(res.body).code).toBe(PROJECT_NOT_FOUND);
			expect(await countLocations(projectId)).toBe(0);
		});

		it("answers 404 PROJECT_NOT_FOUND to another organization and to a project that does not exist", async () => {
			const projectId = await newProject(10);

			const other = await create(outsider, projectId, building().locations);
			const missing = await create(admin, randomUUID(), building().locations);

			for (const res of [other, missing]) {
				expect(res.status).toBe(404);
				expect(problemOf(res.body).code).toBe(PROJECT_NOT_FOUND);
			}
		});

		it("answers 401 without a session", async () => {
			const projectId = await newProject(10);

			const res = await request(server)
				.post(structurePath(projectId))
				.send({ locations: building().locations });

			expect(res.status).toBe(401);
			expect(problemOf(res.body).code).toBe("UNAUTHORIZED");
		});

		it("answers 409 PROJECT_DELIVERED for a delivered project, whoever asks", async () => {
			const projectId = await newProject(10, "delivered");

			for (const who of [admin, manager, assistant]) {
				const res = await create(who, projectId, building().locations);
				expect(res.status).toBe(409);
				expect(problemOf(res.body).code).toBe(PROJECT_DELIVERED);
			}
			expect(await countLocations(projectId)).toBe(0);
		});
	});

	it("moves the project's last activity", async () => {
		const projectId = await newProject(10);
		const before = new Date("2026-01-01T00:00:00Z");
		await db
			.update(project)
			.set({ lastActivityAt: before })
			.where(eq(project.id, projectId));

		await create(manager, projectId, building().locations);

		const [after] = await db
			.select({ lastActivityAt: project.lastActivityAt })
			.from(project)
			.where(eq(project.id, projectId));
		expect(after!.lastActivityAt.getTime()).toBeGreaterThan(before.getTime());
	});

	it("leaves the last activity alone when the request is refused", async () => {
		const projectId = await newProject(1);
		const before = new Date("2026-01-01T00:00:00Z");
		await db
			.update(project)
			.set({ lastActivityAt: before })
			.where(eq(project.id, projectId));

		await create(manager, projectId, building().locations);

		const [after] = await db
			.select({ lastActivityAt: project.lastActivityAt })
			.from(project)
			.where(eq(project.id, projectId));
		expect(after!.lastActivityAt.getTime()).toBe(before.getTime());
	});
});
