import { randomUUID } from "node:crypto";
import {
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	ROOM_NAME_TAKEN,
	TYPOLOGY_ID_TAKEN,
	TYPOLOGY_NAME_TAKEN,
	TYPOLOGY_NOT_FOUND,
	updateTypologyResultSchema,
} from "@bluprint/shared";
import { and, eq } from "drizzle-orm";
import { droppedRoom, room } from "../rooms/room.entity";
import {
	db,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	World,
	world,
	path,
	roomNames,
	detailOf,
	typeOf,
	patchTypology,
	roomsOf,
	problemOf,
	useTypologiesWorld,
} from "../../../test/typologies-support";

useTypologiesWorld();

describe("PATCH /api/projects/:id/typologies/:typologyId", () => {
	const patch = patchTypology;

	async function listOf(w: World, typologyId: string) {
		return roomsOf(await typeOf(w, typologyId));
	}

	it("renames the typology without touching any unit", async () => {
		const w = await world();

		const res = await patch(w, w.typeA, { name: "  Tipologia Z " });

		expect(res.status).toBe(200);
		const result = updateTypologyResultSchema.parse(res.body);
		expect(result.typology).toMatchObject({
			name: "Tipologia Z",
			locationCount: 3,
		});
		expect(result.updatedLocationCount).toBe(0);
		expect(roomNames(await detailOf(w, w.plain))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
		]);
	});

	it("accepts its own name again, even with another case, and refuses another typology's", async () => {
		const w = await world();

		const same = await patch(w, w.typeA, { name: "tipologia a" });
		const taken = await patch(w, w.typeA, { name: " tipologia  b " });

		expect(same.status).toBe(200);
		expect(taken.status).toBe(409);
		expect(problemOf(taken)).toMatchObject({
			code: TYPOLOGY_NAME_TAKEN,
			names: ["tipologia  b"],
		});
	});

	it("enters a new room in every unit and counts them", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: [...current, { id: randomUUID(), name: "Varanda" }],
		});

		expect(res.status).toBe(200);
		expect(
			updateTypologyResultSchema.parse(res.body).updatedLocationCount,
		).toBe(3);
		for (const unit of [w.plain, w.renamer]) {
			expect(roomNames(await detailOf(w, unit))).toEqual([
				expect.any(String),
				"Cozinha",
				"Sacada",
				"Varanda",
			]);
		}
		const bType = await detailOf(w, w.typeBUnit);
		expect(roomNames(bType)).toEqual(["Suíte"]);
	});

	it("lets a unit adopt the room it already has on its own when the typology adds one of that name", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: [...current, { id: randomUUID(), name: " lavanderia" }],
		});

		expect(res.status).toBe(200);
		expect(
			updateTypologyResultSchema.parse(res.body).updatedLocationCount,
		).toBe(3);
		const owner = await detailOf(w, w.owner);
		expect(roomNames(owner)).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"lavanderia",
		]);
		expect(owner.rooms[3]?.typologyRoomId).not.toBeNull();
		expect(owner.changes).toBe(0);
	});

	it("renames a room where the unit did not rename it", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: current.map((entry) =>
				entry.id === w.rooms.cozinha ? { ...entry, name: "Copa" } : entry,
			),
		});

		expect(res.status).toBe(200);
		expect(
			updateTypologyResultSchema.parse(res.body).updatedLocationCount,
		).toBe(3);
		expect(roomNames(await detailOf(w, w.plain))).toContain("Copa");
		expect(roomNames(await detailOf(w, w.owner))).toContain("Copa");
	});

	it("keeps the name a unit gave a room of the typology", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: current.map((entry) =>
				entry.id === w.rooms.sala ? { ...entry, name: "Living" } : entry,
			),
		});

		expect(res.status).toBe(200);
		expect(
			updateTypologyResultSchema.parse(res.body).updatedLocationCount,
		).toBe(2);
		const renamer = await detailOf(w, w.renamer);
		expect(roomNames(renamer)[0]).toBe("Estar");
		expect(renamer.rooms[0]).toMatchObject({ renamed: true });
		expect(roomNames(await detailOf(w, w.plain))[0]).toBe("Living");
	});

	it("takes a room out of every unit but the ones that renamed it, where it stays as theirs", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: current.filter(({ id }) => id !== w.rooms.sala),
		});

		expect(res.status).toBe(200);
		expect(
			updateTypologyResultSchema.parse(res.body).updatedLocationCount,
		).toBe(2);
		expect(roomNames(await detailOf(w, w.plain))).toEqual([
			"Cozinha",
			"Sacada",
		]);
		const renamer = await detailOf(w, w.renamer);
		expect(roomNames(renamer)).toEqual(["Cozinha", "Sacada", "Estar"]);
		expect(renamer.rooms[2]).toMatchObject({
			typologyRoomId: null,
			renamed: false,
		});
		expect(renamer.changes).toBe(1);
	});

	it("forgets the units that had already taken out a room that leaves", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);
		await db.insert(droppedRoom).values({
			locationId: w.plain,
			typologyRoomId: w.rooms.sacada,
		});
		await db
			.delete(room)
			.where(
				and(
					eq(room.locationId, w.plain),
					eq(room.typologyRoomId, w.rooms.sacada),
				),
			);

		await patch(w, w.typeA, {
			rooms: current.filter(({ id }) => id !== w.rooms.sacada),
		});

		expect(
			await db.$count(droppedRoom, eq(droppedRoom.locationId, w.plain)),
		).toBe(0);
	});

	it("keeps the rooms only a unit has and the rooms it took out", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);
		await db.insert(droppedRoom).values({
			locationId: w.plain,
			typologyRoomId: w.rooms.cozinha,
		});
		await db
			.delete(room)
			.where(
				and(
					eq(room.locationId, w.plain),
					eq(room.typologyRoomId, w.rooms.cozinha),
				),
			);

		await patch(w, w.typeA, {
			rooms: [...current, { id: randomUUID(), name: "Varanda" }],
		});

		expect(roomNames(await detailOf(w, w.owner))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Varanda",
			"Lavanderia",
		]);
		const plain = await detailOf(w, w.plain);
		expect(roomNames(plain)).toEqual(["Sala", "Sacada", "Varanda"]);
		expect(plain.droppedRooms.map(({ name }) => name)).toEqual(["Cozinha"]);
	});

	it("reorders the rooms for every unit", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, { rooms: [...current].reverse() });

		expect(res.status).toBe(200);
		expect(
			updateTypologyResultSchema.parse(res.body).updatedLocationCount,
		).toBe(3);
		expect(roomNames(await detailOf(w, w.plain))).toEqual([
			"Sacada",
			"Cozinha",
			"Sala",
		]);
		expect(roomNames(await detailOf(w, w.owner))).toEqual([
			"Sacada",
			"Cozinha",
			"Sala",
			"Lavanderia",
		]);
	});

	it("lets two rooms swap names", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: current.map((entry) => {
				if (entry.id === w.rooms.cozinha) return { ...entry, name: "Sacada" };
				if (entry.id === w.rooms.sacada) return { ...entry, name: "Cozinha" };
				return entry;
			}),
		});

		expect(res.status).toBe(200);
		expect(roomNames(await detailOf(w, w.plain))).toEqual([
			"Sala",
			"Sacada",
			"Cozinha",
		]);
	});

	it("answers 409 ROOM_NAME_TAKEN and changes nothing when a unit has a room of the new name that the typology cannot take over", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: [...current, { id: randomUUID(), name: "Estar" }],
		});

		expect(res.status).toBe(409);
		expect(problemOf(res)).toMatchObject({
			code: ROOM_NAME_TAKEN,
			names: ["Estar"],
		});
		expect(await listOf(w, w.typeA)).toEqual(current);
		expect(roomNames(await detailOf(w, w.plain))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
		]);
	});

	it("answers 409 ROOM_NAME_TAKEN when a rename lands on a room a unit has on its own", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: current.map((entry) =>
				entry.id === w.rooms.cozinha ? { ...entry, name: "Lavanderia" } : entry,
			),
		});

		expect(res.status).toBe(409);
		expect(problemOf(res)).toMatchObject({
			code: ROOM_NAME_TAKEN,
			names: ["Lavanderia"],
		});
		expect(roomNames(await detailOf(w, w.owner))).toContain("Cozinha");
	});

	it("answers 409 TYPOLOGY_ID_TAKEN for a room id of another typology", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const res = await patch(w, w.typeA, {
			rooms: [...current, { id: w.rooms.suite, name: "Suíte" }],
		});

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(TYPOLOGY_ID_TAKEN);
	});

	it("answers 400 for a body with nothing to change or a repeated room name", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);

		const empty = await patch(w, w.typeA, {});
		const repeated = await patch(w, w.typeA, {
			rooms: [...current, { id: randomUUID(), name: " sala" }],
		});

		expect(empty.status).toBe(400);
		expect(problemOf(empty).code).toBe("VALIDATION_FAILED");
		expect(repeated.status).toBe(400);
		expect(problemOf(repeated).code).toBe("VALIDATION_FAILED");
	});

	it("answers 404 TYPOLOGY_NOT_FOUND for a typology of another project", async () => {
		const w = await world();
		const other = await world();

		const res = await manager.agent
			.patch(path(w, `typologies/${other.typeA}`))
			.send({ version: 1, name: "Outra" });

		expect(res.status).toBe(404);
		expect(problemOf(res).code).toBe(TYPOLOGY_NOT_FOUND);
	});

	it("lets the assistant edit, and answers 404 PROJECT_NOT_FOUND to who cannot see the project and 409 PROJECT_DELIVERED for a delivered one", async () => {
		const w = await world();
		const closed = await world("delivered");

		const allowed = await patch(w, w.typeA, { name: "Z" }, assistant);
		const hidden = await patch(w, w.typeA, { name: "Y" }, outsider);
		const unseen = await patch(w, w.typeA, { name: "Y" }, unlinked);
		const shut = await patch(closed, closed.typeA, { name: "Y" }, admin);

		expect(allowed.status).toBe(200);
		expect(hidden.status).toBe(404);
		expect(problemOf(hidden).code).toBe(PROJECT_NOT_FOUND);
		expect(unseen.status).toBe(404);
		expect(problemOf(unseen).code).toBe(PROJECT_NOT_FOUND);
		expect(shut.status).toBe(409);
		expect(problemOf(shut).code).toBe(PROJECT_DELIVERED);
	});

	it("never lets two edits at once leave a unit with the same room twice", async () => {
		const w = await world();
		const current = await listOf(w, w.typeA);
		const { version } = await typeOf(w, w.typeA);

		const results = await Promise.all(
			[1, 2, 3].map((index) =>
				manager.agent.patch(path(w, `typologies/${w.typeA}`)).send({
					version,
					rooms: [...current, { id: randomUUID(), name: `Varanda ${index}` }],
				}),
			),
		);

		expect(results.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
		const names = roomNames(await detailOf(w, w.plain));
		expect(new Set(names).size).toBe(names.length);
	});
});
