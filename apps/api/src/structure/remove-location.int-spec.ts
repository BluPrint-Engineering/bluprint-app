import { randomUUID } from "node:crypto";
import {
	LOCATION_NOT_FOUND,
	locationDetailSchema,
	type NewLocation,
	NO_UNITS_LEFT,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	removeLocationResultSchema,
} from "@bluprint/shared";
import { and, eq, isNull } from "drizzle-orm";
import request from "supertest";
import { project } from "../db/schema";
import { LocationContent } from "./location-content";
import { location } from "./location.entity";
import { room } from "./rooms/room.entity";
import {
	app,
	server,
	db,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	newProject,
	floorNames,
	unitNames,
	entry,
	create,
	readStructure,
	locationPath,
	twoTowers,
	problemOf,
	remove,
	exists,
	balanceOf,
	useRemoveLocationWorld,
} from "../../test/remove-location-support";

useRemoveLocationWorld();

describe("DELETE /api/projects/:id/locations/:locationId", () => {
	describe("a location with nothing below it", () => {
		it.each([
			["a unit", "unit", { floors: 0, units: 1, commonAreas: 0 }],
			["a floor", "floor", { floors: 1, units: 0, commonAreas: 0 }],
			["a common area", "common_area", { floors: 0, units: 0, commonAreas: 1 }],
			["a tower", "tower", { floors: 0, units: 0, commonAreas: 0 }],
		] as const)(
			"deletes %s and answers what was removed",
			async (_label, type, removed) => {
				const projectId = await newProject(100);
				const tower = entry(null, "tower", "Torre A");
				const floor = entry(tower.id, "floor", "1º andar");
				const unit = entry(floor.id, "unit", "101");
				const hall = entry(floor.id, "common_area", "Hall", 1);
				const emptyFloor = entry(tower.id, "floor", "2º andar", 1);
				const emptyTower = entry(null, "tower", "Torre B", 1);
				await create(manager, projectId, [
					tower,
					floor,
					unit,
					hall,
					emptyFloor,
					emptyTower,
				]);
				const target = {
					unit,
					floor: emptyFloor,
					common_area: hall,
					tower: emptyTower,
				}[type];

				const res = await remove(manager, projectId, target.id);

				expect(res.status).toBe(200);
				expect(removeLocationResultSchema.parse(res.body)).toEqual({
					outcome: "deleted",
					removed,
				});
				expect(await exists(target.id)).toBe(false);
				expect(await exists(floor.id)).toBe(true);
			},
		);
	});

	describe("a location with children", () => {
		it("takes a floor with its units and common areas, and nothing else", async () => {
			const projectId = await newProject(100);
			const { a, byName } = await twoTowers(projectId);
			const floor = byName("1º andar", "floor", a.tower.id);
			const hall = entry(floor.id, "common_area", "Hall", 2);
			expect((await create(manager, projectId, [hall])).status).toBe(201);
			const before = await readStructure(projectId);

			const res = await remove(manager, projectId, floor.id);

			expect(removeLocationResultSchema.parse(res.body)).toEqual({
				outcome: "deleted",
				removed: { floors: 1, units: 2, commonAreas: 1 },
			});
			const after = await readStructure(projectId);
			expect(floorNames(after)).toEqual(["2º andar"]);
			expect(after.towers[1]).toEqual(before.towers[1]);
			expect(after.counts).toEqual({
				towers: 2,
				floors: 3,
				units: 6,
				commonAreas: 2,
			});
			expect(await exists(hall.id)).toBe(false);
		});

		it("takes a tower with its floors, units and common areas", async () => {
			const projectId = await newProject(100);
			const { a } = await twoTowers(projectId);

			const res = await remove(manager, projectId, a.tower.id);

			expect(removeLocationResultSchema.parse(res.body)).toEqual({
				outcome: "deleted",
				removed: { floors: 2, units: 4, commonAreas: 1 },
			});
			const after = await readStructure(projectId);
			expect(after.towers.map((tower) => tower.name)).toEqual(["Torre B"]);
			expect(after.counts).toEqual({
				towers: 1,
				floors: 2,
				units: 4,
				commonAreas: 1,
			});
		});

		it("takes the rooms of a unit and leaves other projects alone, even with the same names", async () => {
			const projectId = await newProject(100);
			const other = await newProject(100);
			const first = await twoTowers(projectId);
			await twoTowers(other);
			const roomed = first.a.locations.find((each) => each.name === "101")!;
			const roomId = randomUUID();
			const withRooms = await manager.agent
				.post(`${locationPath(projectId, roomed.id)}/rooms`)
				.send({ id: roomId, name: "Sala" });
			expect(withRooms.status).toBe(201);

			await remove(manager, projectId, first.a.tower.id);

			const rooms = await db
				.select({ id: room.id })
				.from(room)
				.where(eq(room.id, roomId));
			expect(rooms).toEqual([]);
			expect((await readStructure(other)).counts).toEqual({
				towers: 2,
				floors: 4,
				units: 8,
				commonAreas: 2,
			});
		});
	});

	describe("the reservation", () => {
		it("gives the place of a removed unit back, so another can be created", async () => {
			const projectId = await newProject(2);
			const tower = entry(null, "tower", "Torre A");
			const floor = entry(tower.id, "floor", "1º andar");
			const first = entry(floor.id, "unit", "101", 0);
			const second = entry(floor.id, "unit", "102", 1);
			await create(manager, projectId, [tower, floor, first, second]);
			const third = entry(floor.id, "unit", "103", 2);
			const refused = await create(manager, projectId, [third]);
			expect(refused.status).toBe(409);
			expect(problemOf(refused.body).code).toBe(NO_UNITS_LEFT);
			expect(await balanceOf(projectId)).toEqual({
				reserved: 2,
				used: 2,
				remaining: 0,
			});

			await remove(manager, projectId, first.id);

			expect(await balanceOf(projectId)).toEqual({
				reserved: 2,
				used: 1,
				remaining: 1,
			});
			expect((await create(manager, projectId, [third])).status).toBe(201);
		});

		it("gives back the places of every unit and common area of a removed floor and tower", async () => {
			const projectId = await newProject(100);
			const { a, byName } = await twoTowers(projectId);
			expect((await balanceOf(projectId)).used).toBe(10);

			await remove(
				manager,
				projectId,
				byName("1º andar", "floor", a.tower.id).id,
			);
			expect((await balanceOf(projectId)).used).toBe(8);

			await remove(manager, projectId, a.tower.id);
			expect((await balanceOf(projectId)).used).toBe(5);
		});
	});

	describe("the order of what stays", () => {
		async function ninthFloor(
			projectId: string,
			names = ["901", "902", "903", "904"],
		) {
			const tower = entry(null, "tower", "Torre A");
			const floor = entry(tower.id, "floor", "9º andar");
			const units = names.map((name, at) => entry(floor.id, "unit", name, at));
			expect(
				(await create(manager, projectId, [tower, floor, ...units])).status,
			).toBe(201);
			return { floor, units };
		}

		async function positionsUnder(parentId: string) {
			const rows = await db
				.select({ name: location.name, position: location.position })
				.from(location)
				.where(eq(location.parentId, parentId))
				.orderBy(location.position);
			return rows.map(({ name, position }) => `${position}:${name}`);
		}

		it("keeps the place of what stays and puts a unit added without a position last", async () => {
			const projectId = await newProject(100);
			const { floor, units } = await ninthFloor(projectId);
			await remove(manager, projectId, units[0]!.id);
			await remove(manager, projectId, units[1]!.id);
			expect(await positionsUnder(floor.id)).toEqual(["2:903", "3:904"]);

			const added = {
				id: randomUUID(),
				parentId: floor.id,
				type: "unit" as const,
				name: "905",
			};
			expect((await create(manager, projectId, [added])).status).toBe(201);

			expect(unitNames(await readStructure(projectId))).toEqual([
				"903",
				"904",
				"905",
			]);
			expect(await positionsUnder(floor.id)).toEqual([
				"2:903",
				"3:904",
				"4:905",
			]);
		});

		it("puts what is added to the project without a position after the last tower and common area", async () => {
			const projectId = await newProject(100);
			const { a } = await twoTowers(projectId);
			await remove(manager, projectId, a.tower.id);
			const added = {
				id: randomUUID(),
				parentId: null,
				type: "tower" as const,
				name: "Torre C",
			};
			expect((await create(manager, projectId, [added])).status).toBe(201);

			const roots = await db
				.select({ name: location.name, position: location.position })
				.from(location)
				.where(
					and(eq(location.projectId, projectId), isNull(location.parentId)),
				)
				.orderBy(location.position);
			expect(roots).toEqual([
				{ name: "Torre B", position: 1 },
				{ name: "Guarita", position: 2 },
				{ name: "Torre C", position: 3 },
			]);
		});

		it("puts a location created at a taken place before the ones from there on", async () => {
			const projectId = await newProject(100);
			const { floor } = await ninthFloor(projectId);

			const added = entry(floor.id, "unit", "900", 1);
			expect((await create(manager, projectId, [added])).status).toBe(201);

			expect(await positionsUnder(floor.id)).toEqual([
				"0:901",
				"1:900",
				"2:902",
				"3:903",
				"4:904",
			]);
		});

		it.each([
			["in the order they were removed", ["902", "904"]],
			["in the reverse order", ["904", "902"]],
		])(
			"brings back two removed units of the same floor, undone %s, to their places",
			async (_label, undoOrder) => {
				const projectId = await newProject(100);
				const { units } = await ninthFloor(projectId, [
					"901",
					"902",
					"903",
					"904",
					"905",
				]);
				const removed = new Map<string, NewLocation>();
				for (const name of ["902", "904"]) {
					const unit = units.find((each) => each.name === name)!;
					const { position } = locationDetailSchema.parse(
						(await manager.agent.get(locationPath(projectId, unit.id))).body,
					);
					expect((await remove(manager, projectId, unit.id)).status).toBe(200);
					removed.set(name, { ...unit, position });
				}

				for (const name of undoOrder) {
					expect(
						(await create(manager, projectId, [removed.get(name)!])).status,
					).toBe(201);
				}

				expect(unitNames(await readStructure(projectId))).toEqual([
					"901",
					"902",
					"903",
					"904",
					"905",
				]);
			},
		);
	});

	describe("who may remove", () => {
		it.each([
			["the admin of the organization", () => admin],
			["a manager of the project", () => manager],
			["an assistant of the project", () => assistant],
		])("lets %s remove", async (_label, who) => {
			const projectId = await newProject(100);
			const { a } = await twoTowers(projectId);

			const res = await remove(who(), projectId, a.tower.id);

			expect(res.status).toBe(200);
			expect(await exists(a.tower.id)).toBe(false);
		});

		it("answers 404 PROJECT_NOT_FOUND to someone without a membership, to another organization and to a project that does not exist", async () => {
			const projectId = await newProject(100);
			const { a } = await twoTowers(projectId);

			const results = [
				await remove(unlinked, projectId, a.tower.id),
				await remove(outsider, projectId, a.tower.id),
				await remove(admin, randomUUID(), a.tower.id),
			];

			for (const res of results) {
				expect(res.status).toBe(404);
				expect(problemOf(res.body).code).toBe(PROJECT_NOT_FOUND);
			}
			expect(await exists(a.tower.id)).toBe(true);
		});

		it("answers 401 without a session", async () => {
			const projectId = await newProject(100);
			const { a } = await twoTowers(projectId);

			const res = await request(server).delete(
				locationPath(projectId, a.tower.id),
			);

			expect(res.status).toBe(401);
			expect(problemOf(res.body).code).toBe("UNAUTHORIZED");
			expect(await exists(a.tower.id)).toBe(true);
		});
	});

	it("answers 404 LOCATION_NOT_FOUND for a location of another project, for one that does not exist and for one already removed", async () => {
		const mine = await newProject(100);
		const other = await newProject(100);
		const { a } = await twoTowers(other);
		const own = await twoTowers(mine);
		await remove(manager, mine, own.a.tower.id);

		for (const id of [a.tower.id, randomUUID(), own.a.tower.id]) {
			const res = await remove(manager, mine, id);

			expect(res.status).toBe(404);
			expect(problemOf(res.body).code).toBe(LOCATION_NOT_FOUND);
		}
		expect(await exists(a.tower.id)).toBe(true);
	});

	it("answers 409 PROJECT_DELIVERED to everyone and removes nothing", async () => {
		const projectId = await newProject(100);
		const { a } = await twoTowers(projectId);
		await db
			.update(project)
			.set({ status: "delivered" })
			.where(eq(project.id, projectId));

		for (const who of [admin, manager, assistant]) {
			const res = await remove(who, projectId, a.tower.id);
			expect(res.status).toBe(409);
			expect(problemOf(res.body).code).toBe(PROJECT_DELIVERED);
		}
		expect(await exists(a.tower.id)).toBe(true);
	});

	it("never deletes a subtree that holds content", async () => {
		const projectId = await newProject(100);
		const { a } = await twoTowers(projectId);
		const hasContent = jest
			.spyOn(app.get(LocationContent), "hasContent")
			.mockResolvedValueOnce(true);
		const logged = jest.spyOn(console, "error").mockImplementation(() => {});

		const res = await remove(manager, projectId, a.tower.id);

		hasContent.mockRestore();
		logged.mockRestore();
		expect(res.status).toBe(500);
		expect(problemOf(res.body).code).toBe("INTERNAL_SERVER_ERROR");
		expect(await exists(a.tower.id)).toBe(true);
		expect((await readStructure(projectId)).counts.units).toBe(8);
	});

	it("moves the project's last activity", async () => {
		const projectId = await newProject(100);
		const { a } = await twoTowers(projectId);
		const before = new Date("2026-01-01T00:00:00Z");
		await db
			.update(project)
			.set({ lastActivityAt: before })
			.where(eq(project.id, projectId));

		await remove(manager, projectId, a.tower.id);

		const [row] = await db
			.select({ at: project.lastActivityAt })
			.from(project)
			.where(eq(project.id, projectId));
		expect(row!.at.getTime()).toBeGreaterThan(before.getTime());
	});
});
