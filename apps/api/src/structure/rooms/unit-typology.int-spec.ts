import { randomUUID } from "node:crypto";
import {
	LOCATION_KIND_INVALID,
	locationDetailSchema,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	ROOM_NAME_TAKEN,
	ROOM_NOT_FOUND,
	TYPOLOGY_NOT_FOUND,
} from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { droppedRoom } from "./room.entity";
import {
	db,
	manager,
	outsider,
	World,
	world,
	path,
	roomNames,
	detailOf,
	roomIdOf,
	problemOf,
	useRoomsWorld,
} from "../../../test/rooms-support";

useRoomsWorld();

describe("DELETE /api/projects/:id/locations/:unitId/dropped-rooms/:typologyRoomId", () => {
	async function dropSacada(w: World) {
		const sacada = await roomIdOf(w, w.unitA1, "Sacada");
		await manager.agent.delete(path(w, `rooms/${sacada}`));
	}

	it("gives the room back with its name and place in the typology", async () => {
		const w = await world();
		await dropSacada(w);

		const res = await manager.agent.delete(
			path(w, `locations/${w.unitA1}/dropped-rooms/${w.typeARooms.sacada}`),
		);

		expect(res.status).toBe(200);
		const detail = locationDetailSchema.parse(res.body);
		expect(roomNames(detail)).toEqual(["Sala", "Cozinha", "Sacada"]);
		expect(detail.rooms[2]?.typologyRoomId).toBe(w.typeARooms.sacada);
		expect(detail.droppedRooms).toEqual([]);
		expect(detail.changes).toBe(0);
	});

	it("answers 404 ROOM_NOT_FOUND for a room the unit did not take out", async () => {
		const w = await world();

		const res = await manager.agent.delete(
			path(w, `locations/${w.unitA1}/dropped-rooms/${w.typeARooms.sacada}`),
		);

		expect(res.status).toBe(404);
		expect(problemOf(res).code).toBe(ROOM_NOT_FOUND);
	});

	it("answers 409 ROOM_NAME_TAKEN when the unit has a room of that name by now", async () => {
		const w = await world();
		await dropSacada(w);
		await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send({ id: randomUUID(), name: "sacada" });

		const res = await manager.agent.delete(
			path(w, `locations/${w.unitA1}/dropped-rooms/${w.typeARooms.sacada}`),
		);

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(ROOM_NAME_TAKEN);
		expect((await detailOf(w, w.unitA1)).droppedRooms).toHaveLength(1);
	});

	it("answers 400 LOCATION_KIND_INVALID for a floor", async () => {
		const w = await world();

		const res = await manager.agent.delete(
			path(w, `locations/${w.floor}/dropped-rooms/${w.typeARooms.sacada}`),
		);

		expect(res.status).toBe(400);
		expect(problemOf(res).code).toBe(LOCATION_KIND_INVALID);
	});

	it("answers 409 PROJECT_DELIVERED for a delivered project", async () => {
		const w = await world("delivered");

		const res = await manager.agent.delete(
			path(w, `locations/${w.unitA1}/dropped-rooms/${w.typeARooms.sacada}`),
		);

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(PROJECT_DELIVERED);
	});
});

describe("PUT /api/projects/:id/locations/:unitId/typology", () => {
	async function changeUnitA1(w: World) {
		await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send({ id: randomUUID(), name: "Lavanderia" });
		await manager.agent.delete(
			path(w, `rooms/${await roomIdOf(w, w.unitA1, "Sacada")}`),
		);
		await manager.agent
			.patch(path(w, `rooms/${await roomIdOf(w, w.unitA1, "Sala")}`))
			.send({ name: "Sala de estar" });
	}

	it("starts the unit over on the rooms of the new typology", async () => {
		const w = await world();
		await changeUnitA1(w);

		const res = await manager.agent
			.put(path(w, `locations/${w.unitA1}/typology`))
			.send({ typologyId: w.typeB });

		expect(res.status).toBe(200);
		const detail = locationDetailSchema.parse(res.body);
		expect(detail.typology).toEqual({ id: w.typeB, name: "Tipologia B" });
		expect(roomNames(detail)).toEqual(["Sala", "Suíte"]);
		expect(detail.droppedRooms).toEqual([]);
		expect(detail.changes).toBe(0);
		expect(roomNames(await detailOf(w, w.unitA2))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
		]);
	});

	it("gives a unit without a typology the rooms of the one it takes", async () => {
		const w = await world();

		const res = await manager.agent
			.put(path(w, `locations/${w.unitBare}/typology`))
			.send({ typologyId: w.typeA });

		const detail = locationDetailSchema.parse(res.body);
		expect(roomNames(detail)).toEqual(["Sala", "Cozinha", "Sacada"]);
		expect(detail.typology?.id).toBe(w.typeA);
	});

	it("keeps the current rooms, in order, as rooms only the unit has when it ends up without a typology", async () => {
		const w = await world();
		await changeUnitA1(w);

		const res = await manager.agent
			.put(path(w, `locations/${w.unitA1}/typology`))
			.send({ typologyId: null });

		expect(res.status).toBe(200);
		const detail = locationDetailSchema.parse(res.body);
		expect(detail.typology).toBeNull();
		expect(roomNames(detail)).toEqual([
			"Sala de estar",
			"Cozinha",
			"Lavanderia",
		]);
		expect(
			detail.rooms.every(({ typologyRoomId }) => typologyRoomId === null),
		).toBe(true);
		expect(detail.rooms.every(({ renamed }) => !renamed)).toBe(true);
		expect(detail.droppedRooms).toEqual([]);
		expect(detail.changes).toBe(0);
		expect(
			await db.$count(droppedRoom, eq(droppedRoom.locationId, w.unitA1)),
		).toBe(0);
	});

	it("changes nothing when the unit already follows that typology", async () => {
		const w = await world();
		await changeUnitA1(w);

		const res = await manager.agent
			.put(path(w, `locations/${w.unitA1}/typology`))
			.send({ typologyId: w.typeA });

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body).changes).toBe(3);
	});

	it("answers 400 TYPOLOGY_NOT_FOUND for a typology of another project", async () => {
		const w = await world();
		const other = await world();

		for (const typologyId of [other.typeA, randomUUID()]) {
			const res = await manager.agent
				.put(path(w, `locations/${w.unitA1}/typology`))
				.send({ typologyId });
			expect(res.status).toBe(400);
			expect(problemOf(res).code).toBe(TYPOLOGY_NOT_FOUND);
		}
		expect(roomNames(await detailOf(w, w.unitA1))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
		]);
	});

	it("answers 400 LOCATION_KIND_INVALID for a floor", async () => {
		const w = await world();

		const res = await manager.agent
			.put(path(w, `locations/${w.floor}/typology`))
			.send({ typologyId: w.typeA });

		expect(res.status).toBe(400);
		expect(problemOf(res).code).toBe(LOCATION_KIND_INVALID);
	});

	it("answers 404 PROJECT_NOT_FOUND to who cannot see the project and 409 PROJECT_DELIVERED for a delivered one", async () => {
		const w = await world();
		const delivered = await world("delivered");

		const unseen = await outsider.agent
			.put(path(w, `locations/${w.unitA1}/typology`))
			.send({ typologyId: null });
		const closed = await manager.agent
			.put(path(delivered, `locations/${delivered.unitA1}/typology`))
			.send({ typologyId: null });

		expect(problemOf(unseen).code).toBe(PROJECT_NOT_FOUND);
		expect(problemOf(closed).code).toBe(PROJECT_DELIVERED);
		expect(
			(await detailOf(delivered, delivered.unitA1)).typology,
		).not.toBeNull();
	});
});

describe("POST /api/projects/:id/locations/:unitId/typology/reset", () => {
	it("undoes the three kinds of change", async () => {
		const w = await world();
		await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send({ id: randomUUID(), name: "Lavanderia" });
		const sacada = await roomIdOf(w, w.unitA1, "Sacada");
		await manager.agent.delete(path(w, `rooms/${sacada}`));
		const sala = await roomIdOf(w, w.unitA1, "Sala");
		await manager.agent
			.patch(path(w, `rooms/${sala}`))
			.send({ name: "Sala de estar" });

		const res = await manager.agent.post(
			path(w, `locations/${w.unitA1}/typology/reset`),
		);

		expect(res.status).toBe(200);
		const detail = locationDetailSchema.parse(res.body);
		expect(roomNames(detail)).toEqual(["Sala", "Cozinha", "Sacada"]);
		expect(detail.rooms.every(({ renamed }) => !renamed)).toBe(true);
		expect(detail.droppedRooms).toEqual([]);
		expect(detail.changes).toBe(0);
		expect(detail.rooms[0]?.id).toBe(sala);
	});

	it("restores two rooms that swapped names", async () => {
		const w = await world();
		const sala = await roomIdOf(w, w.unitA1, "Sala");
		const cozinha = await roomIdOf(w, w.unitA1, "Cozinha");
		await manager.agent.patch(path(w, `rooms/${sala}`)).send({ name: "Tmp" });
		await manager.agent
			.patch(path(w, `rooms/${cozinha}`))
			.send({ name: "Sala" });
		await manager.agent
			.patch(path(w, `rooms/${sala}`))
			.send({ name: "Cozinha" });

		const res = await manager.agent.post(
			path(w, `locations/${w.unitA1}/typology/reset`),
		);

		expect(res.status).toBe(200);
		expect(roomNames(locationDetailSchema.parse(res.body))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
		]);
	});

	it("leaves a unit without a typology as it is", async () => {
		const w = await world();

		const res = await manager.agent.post(
			path(w, `locations/${w.unitBare}/typology/reset`),
		);

		expect(res.status).toBe(200);
		expect(roomNames(locationDetailSchema.parse(res.body))).toEqual([
			"Quarto",
			"Banheiro",
		]);
	});

	it("answers 400 LOCATION_KIND_INVALID for a floor", async () => {
		const w = await world();

		const res = await manager.agent.post(
			path(w, `locations/${w.floor}/typology/reset`),
		);

		expect(res.status).toBe(400);
		expect(problemOf(res).code).toBe(LOCATION_KIND_INVALID);
	});

	it("answers 409 PROJECT_DELIVERED for a delivered project", async () => {
		const w = await world("delivered");

		const res = await manager.agent.post(
			path(w, `locations/${w.unitA1}/typology/reset`),
		);

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(PROJECT_DELIVERED);
	});
});
