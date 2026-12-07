import { randomUUID } from "node:crypto";
import { locationDetailSchema, type NewLocation } from "@bluprint/shared";
import {
	manager,
	structurePath,
	newProject,
	unitNames,
	entry,
	create,
	readStructure,
	locationPath,
	remove,
	ninthFloor,
	useRemoveLocationWorld,
} from "../../test/remove-location-support";

useRemoveLocationWorld();

describe("DELETE /api/projects/:id/locations/:locationId", () => {
	describe("undoing a removal", () => {
		it("brings a unit from the middle of the floor back to its exact place", async () => {
			const projectId = await newProject(100);
			const tower = entry(null, "tower", "Torre A");
			const floor = entry(tower.id, "floor", "9º andar");
			const units = ["901", "902", "903", "904"].map((name, at) =>
				entry(floor.id, "unit", name, at),
			);
			await create(manager, projectId, [tower, floor, ...units]);
			const middle = units[1]!;
			const before = locationDetailSchema.parse(
				(await manager.agent.get(locationPath(projectId, middle.id))).body,
			);

			expect((await remove(manager, projectId, middle.id)).status).toBe(200);
			expect(unitNames(await readStructure(projectId))).toEqual([
				"901",
				"903",
				"904",
			]);
			const undone = await create(manager, projectId, [
				{ ...middle, position: before.position },
			]);

			expect(undone.status).toBe(201);
			expect(unitNames(await readStructure(projectId))).toEqual([
				"901",
				"902",
				"903",
				"904",
			]);
			const after = locationDetailSchema.parse(
				(await manager.agent.get(locationPath(projectId, middle.id))).body,
			);
			expect(after.position).toBe(before.position);
		});

		it("brings a unit back as it was, with its id, place, typology, rooms and changes", async () => {
			const projectId = await newProject(100);
			const tower = entry(null, "tower", "Torre A");
			const floor = entry(tower.id, "floor", "9º andar");
			const neighbour = entry(floor.id, "unit", "903", 0);
			const unit = {
				...entry(floor.id, "unit", "904", 1),
				typologyId: randomUUID(),
			};
			const typeRooms = ["Sala", "Cozinha", "Sacada"].map((name) => ({
				id: randomUUID(),
				name,
			}));
			const typologies = [
				{
					id: unit.typologyId,
					name: "Tipologia A",
					locationType: "unit",
					rooms: typeRooms,
				},
			];
			const created = await manager.agent
				.post(structurePath(projectId))
				.send({ typologies, locations: [tower, floor, neighbour, unit] });
			expect(created.status).toBe(201);
			const base = `${locationPath(projectId, unit.id)}`;
			const roomsOf = async () =>
				locationDetailSchema.parse((await manager.agent.get(base)).body);
			const sala = (await roomsOf()).rooms.find(
				(each) => each.name === "Sala",
			)!;
			const sacada = typeRooms[2]!;
			await manager.agent
				.patch(`/api/projects/${projectId}/rooms/${sala.id}`)
				.send({ name: "Estar" });
			await manager.agent.delete(
				`/api/projects/${projectId}/rooms/${(await roomsOf()).rooms.find((each) => each.name === "Sacada")!.id}`,
			);
			await manager.agent
				.post(`${base}/rooms`)
				.send({ id: randomUUID(), name: "Lavanderia" });
			const before = await roomsOf();
			expect(before.changes).toBe(3);

			expect((await remove(manager, projectId, unit.id)).status).toBe(200);
			const undone = await create(manager, projectId, [
				{
					id: unit.id,
					parentId: floor.id,
					type: "unit",
					name: unit.name,
					position: before.position,
					typologyId: unit.typologyId,
					rooms: before.rooms.map(({ id, name, typologyRoomId, renamed }) => ({
						id,
						name,
						...(typologyRoomId ? { typologyRoomId } : {}),
						...(renamed ? { renamed } : {}),
					})),
					droppedRooms: before.droppedRooms.map(
						({ typologyRoomId }) => typologyRoomId,
					),
				},
			]);

			expect(undone.status).toBe(201);
			expect(await roomsOf()).toEqual(before);
			expect(before.droppedRooms).toEqual([
				{ typologyRoomId: sacada.id, name: "Sacada" },
			]);
			expect(unitNames(await readStructure(projectId))).toEqual(["903", "904"]);
		});
	});

	describe("the order of what stays", () => {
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
});
