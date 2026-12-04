import { randomUUID } from "node:crypto";
import {
	LOCATION_KIND_INVALID,
	LOCATION_NOT_FOUND,
	locationDetailSchema,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	ROOM_ID_TAKEN,
	ROOM_NAME_TAKEN,
	ROOM_NOT_FOUND,
} from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { project } from "../../db/schema";
import { droppedRoom, room } from "./room.entity";
import { typologyRoom } from "../typologies/typology.entity";
import {
	db,
	admin,
	manager,
	assistant,
	unlinked,
	outsider,
	world,
	path,
	roomNames,
	detailOf,
	roomIdOf,
	problemOf,
	useRoomsWorld,
} from "../../../test/rooms-support";

useRoomsWorld();

describe("POST /api/projects/:id/locations/:locationId/rooms", () => {
	it("adds a room only the unit has, after its others, and counts it as a change", async () => {
		const w = await world();

		const res = await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send({ id: randomUUID(), name: "  Lavanderia " });

		expect(res.status).toBe(201);
		const detail = locationDetailSchema.parse(res.body);
		expect(roomNames(detail)).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Lavanderia",
		]);
		expect(detail.rooms[3]).toMatchObject({
			typologyRoomId: null,
			renamed: false,
		});
		expect(detail.changes).toBe(1);
		expect(roomNames(await detailOf(w, w.unitA2))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
		]);
	});

	it("adds a room to a unit without a typology and to a common area", async () => {
		const w = await world();

		const bare = await assistant.agent
			.post(path(w, `locations/${w.unitBare}/rooms`))
			.send({ id: randomUUID(), name: "Varanda" });
		const area = await admin.agent
			.post(path(w, `locations/${w.area}/rooms`))
			.send({ id: randomUUID(), name: "Banheiro" });

		expect(bare.status).toBe(201);
		expect(roomNames(locationDetailSchema.parse(bare.body))).toEqual([
			"Quarto",
			"Banheiro",
			"Varanda",
		]);
		expect(locationDetailSchema.parse(bare.body).changes).toBe(0);
		expect(area.status).toBe(201);
		expect(roomNames(locationDetailSchema.parse(area.body))).toEqual([
			"Cozinha",
			"Banheiro",
		]);
	});

	it("answers the same 201 for the same id and adds nothing the second time", async () => {
		const w = await world();
		const body = { id: randomUUID(), name: "Lavanderia" };

		const first = await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send(body);
		const again = await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send(body);

		expect(again.status).toBe(201);
		expect(again.body).toEqual(first.body);
		expect(await db.$count(room, eq(room.locationId, w.unitA1))).toBe(4);
	});

	it("answers 409 ROOM_ID_TAKEN for an id that belongs to a room elsewhere", async () => {
		const w = await world();
		const taken = await roomIdOf(w, w.unitA2, "Sala");

		const res = await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send({ id: taken, name: "Lavanderia" });

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(ROOM_ID_TAKEN);
		expect(roomNames(await detailOf(w, w.unitA1))).not.toContain("Lavanderia");
	});

	it.each(["sala", "  SALA  ", "Sacada"])(
		"answers 409 ROOM_NAME_TAKEN for %j, ignoring case and spaces",
		async (name) => {
			const w = await world();

			const res = await manager.agent
				.post(path(w, `locations/${w.unitA1}/rooms`))
				.send({ id: randomUUID(), name });

			expect(res.status).toBe(409);
			expect(problemOf(res)).toMatchObject({
				code: ROOM_NAME_TAKEN,
				names: [name.trim()],
			});
		},
	);

	it("lets two units have a room of the same name", async () => {
		const w = await world();

		const res = await manager.agent
			.post(path(w, `locations/${w.unitBare}/rooms`))
			.send({ id: randomUUID(), name: "Sala" });

		expect(res.status).toBe(201);
	});

	it("answers 400 LOCATION_KIND_INVALID for a tower and a floor", async () => {
		const w = await world();

		for (const id of [w.tower, w.floor]) {
			const res = await manager.agent
				.post(path(w, `locations/${id}/rooms`))
				.send({ id: randomUUID(), name: "Sala" });
			expect(res.status).toBe(400);
			expect(problemOf(res).code).toBe(LOCATION_KIND_INVALID);
		}
	});

	it("answers 400 for an empty or oversized name", async () => {
		const w = await world();

		for (const name of ["   ", "x".repeat(61)]) {
			const res = await manager.agent
				.post(path(w, `locations/${w.unitA1}/rooms`))
				.send({ id: randomUUID(), name });
			expect(res.status).toBe(400);
			expect(problemOf(res).code).toBe("VALIDATION_FAILED");
		}
	});

	it("answers 404 LOCATION_NOT_FOUND for a location of another project", async () => {
		const w = await world();
		const other = await world();

		const res = await manager.agent
			.post(path(w, `locations/${other.unitA1}/rooms`))
			.send({ id: randomUUID(), name: "Lavanderia" });

		expect(res.status).toBe(404);
		expect(problemOf(res).code).toBe(LOCATION_NOT_FOUND);
	});

	it("answers 404 PROJECT_NOT_FOUND to whoever cannot see the project", async () => {
		const w = await world();

		for (const person of [unlinked, outsider]) {
			const res = await person.agent
				.post(path(w, `locations/${w.unitA1}/rooms`))
				.send({ id: randomUUID(), name: "Lavanderia" });
			expect(res.status).toBe(404);
			expect(problemOf(res).code).toBe(PROJECT_NOT_FOUND);
		}
		expect(await db.$count(room, eq(room.locationId, w.unitA1))).toBe(3);
	});

	it("answers 409 PROJECT_DELIVERED for a delivered project, whoever asks", async () => {
		const w = await world("delivered");

		for (const person of [admin, manager, assistant]) {
			const res = await person.agent
				.post(path(w, `locations/${w.unitA1}/rooms`))
				.send({ id: randomUUID(), name: "Lavanderia" });
			expect(res.status).toBe(409);
			expect(problemOf(res).code).toBe(PROJECT_DELIVERED);
		}
		expect(await db.$count(room, eq(room.locationId, w.unitA1))).toBe(3);
	});

	it("moves the project's last activity", async () => {
		const w = await world();
		const before = new Date("2020-01-01T00:00:00Z");
		await db
			.update(project)
			.set({ lastActivityAt: before })
			.where(eq(project.id, w.projectId));

		await manager.agent
			.post(path(w, `locations/${w.unitA1}/rooms`))
			.send({ id: randomUUID(), name: "Lavanderia" });

		const [after] = await db
			.select({ lastActivityAt: project.lastActivityAt })
			.from(project)
			.where(eq(project.id, w.projectId));
		expect(after!.lastActivityAt.getTime()).toBeGreaterThan(before.getTime());
	});

	it("never lets two requests at once leave the same name twice", async () => {
		const w = await world();

		const results = await Promise.all(
			[1, 2, 3].map(() =>
				manager.agent
					.post(path(w, `locations/${w.unitBare}/rooms`))
					.send({ id: randomUUID(), name: "Lavanderia" }),
			),
		);

		expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
		expect(await db.$count(room, eq(room.locationId, w.unitBare))).toBe(3);
	});
});

describe("PATCH /api/projects/:id/rooms/:roomId", () => {
	it("renames a room of the typology in this unit only, and counts it as a change", async () => {
		const w = await world();
		const sala = await roomIdOf(w, w.unitA1, "Sala");

		const res = await manager.agent
			.patch(path(w, `rooms/${sala}`))
			.send({ name: "Sala de estar" });

		expect(res.status).toBe(200);
		const detail = locationDetailSchema.parse(res.body);
		expect(roomNames(detail)).toEqual(["Sala de estar", "Cozinha", "Sacada"]);
		expect(detail.rooms[0]).toMatchObject({ renamed: true });
		expect(detail.changes).toBe(1);
		expect(roomNames(await detailOf(w, w.unitA2))[0]).toBe("Sala");
		const [typeRoom] = await db
			.select({ name: typologyRoom.name })
			.from(typologyRoom)
			.where(eq(typologyRoom.id, w.typeARooms.sala));
		expect(typeRoom!.name).toBe("Sala");
	});

	it("renames a room only the unit has and a room of a common area without a change", async () => {
		const w = await world();
		const quarto = await roomIdOf(w, w.unitBare, "Quarto");
		const cozinha = await roomIdOf(w, w.area, "Cozinha");

		const own = await assistant.agent
			.patch(path(w, `rooms/${quarto}`))
			.send({ name: "Suíte" });
		const common = await admin.agent
			.patch(path(w, `rooms/${cozinha}`))
			.send({ name: "Copa" });

		expect(own.status).toBe(200);
		expect(roomNames(locationDetailSchema.parse(own.body))[0]).toBe("Suíte");
		expect(locationDetailSchema.parse(own.body).rooms[0]).toMatchObject({
			renamed: false,
		});
		expect(roomNames(locationDetailSchema.parse(common.body))).toEqual([
			"Copa",
		]);
	});

	it("accepts a change of case or spacing on the room itself", async () => {
		const w = await world();
		const sala = await roomIdOf(w, w.unitA1, "Sala");

		const res = await manager.agent
			.patch(path(w, `rooms/${sala}`))
			.send({ name: "SALA" });

		expect(res.status).toBe(200);
		expect(roomNames(locationDetailSchema.parse(res.body))[0]).toBe("SALA");
	});

	it("answers 409 ROOM_NAME_TAKEN for the name of another room of the unit", async () => {
		const w = await world();
		const sala = await roomIdOf(w, w.unitA1, "Sala");

		const res = await manager.agent
			.patch(path(w, `rooms/${sala}`))
			.send({ name: " cozinha " });

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(ROOM_NAME_TAKEN);
		expect(roomNames(await detailOf(w, w.unitA1))[0]).toBe("Sala");
	});

	it("answers 404 ROOM_NOT_FOUND for a room that does not exist or is in another project", async () => {
		const w = await world();
		const other = await world();
		const foreign = await roomIdOf(other, other.unitA1, "Sala");

		for (const id of [randomUUID(), foreign]) {
			const res = await manager.agent
				.patch(path(w, `rooms/${id}`))
				.send({ name: "Lavanderia" });
			expect(res.status).toBe(404);
			expect(problemOf(res).code).toBe(ROOM_NOT_FOUND);
		}
		expect(roomNames(await detailOf(other, other.unitA1))[0]).toBe("Sala");
	});

	it("answers 404 PROJECT_NOT_FOUND to whoever cannot see the project", async () => {
		const w = await world();
		const sala = await roomIdOf(w, w.unitA1, "Sala");

		for (const person of [unlinked, outsider]) {
			const res = await person.agent
				.patch(path(w, `rooms/${sala}`))
				.send({ name: "Lavanderia" });
			expect(res.status).toBe(404);
			expect(problemOf(res).code).toBe(PROJECT_NOT_FOUND);
		}
	});

	it("answers 409 PROJECT_DELIVERED for a delivered project", async () => {
		const w = await world("delivered");
		const sala = await roomIdOf(w, w.unitA1, "Sala");

		const res = await manager.agent
			.patch(path(w, `rooms/${sala}`))
			.send({ name: "Lavanderia" });

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(PROJECT_DELIVERED);
	});
});

describe("DELETE /api/projects/:id/rooms/:roomId", () => {
	it("deletes a room only the unit has", async () => {
		const w = await world();
		const quarto = await roomIdOf(w, w.unitBare, "Quarto");

		const res = await manager.agent.delete(path(w, `rooms/${quarto}`));

		expect(res.status).toBe(200);
		expect(roomNames(locationDetailSchema.parse(res.body))).toEqual([
			"Banheiro",
		]);
		expect(
			await db.$count(droppedRoom, eq(droppedRoom.locationId, w.unitBare)),
		).toBe(0);
	});

	it("records a room of the typology as taken out of this unit only", async () => {
		const w = await world();
		const sacada = await roomIdOf(w, w.unitA1, "Sacada");

		const res = await manager.agent.delete(path(w, `rooms/${sacada}`));

		expect(res.status).toBe(200);
		const detail = locationDetailSchema.parse(res.body);
		expect(roomNames(detail)).toEqual(["Sala", "Cozinha"]);
		expect(detail.droppedRooms).toEqual([
			{ typologyRoomId: w.typeARooms.sacada, name: "Sacada" },
		]);
		expect(detail.changes).toBe(1);
		expect(roomNames(await detailOf(w, w.unitA2))).toContain("Sacada");
	});

	it("deletes a room of a common area", async () => {
		const w = await world();
		const cozinha = await roomIdOf(w, w.area, "Cozinha");

		const res = await assistant.agent.delete(path(w, `rooms/${cozinha}`));

		expect(res.status).toBe(200);
		expect(locationDetailSchema.parse(res.body).rooms).toEqual([]);
	});

	it("answers 404 ROOM_NOT_FOUND the second time", async () => {
		const w = await world();
		const sala = await roomIdOf(w, w.unitA1, "Sala");
		await manager.agent.delete(path(w, `rooms/${sala}`));

		const again = await manager.agent.delete(path(w, `rooms/${sala}`));

		expect(again.status).toBe(404);
		expect(problemOf(again).code).toBe(ROOM_NOT_FOUND);
	});

	it("answers 409 PROJECT_DELIVERED for a delivered project and 404 for who cannot see it", async () => {
		const delivered = await world("delivered");
		const hidden = await world();
		const sala = await roomIdOf(delivered, delivered.unitA1, "Sala");
		const hiddenSala = await roomIdOf(hidden, hidden.unitA1, "Sala");

		const closed = await manager.agent.delete(path(delivered, `rooms/${sala}`));
		const unseen = await outsider.agent.delete(
			path(hidden, `rooms/${hiddenSala}`),
		);

		expect(closed.status).toBe(409);
		expect(problemOf(closed).code).toBe(PROJECT_DELIVERED);
		expect(unseen.status).toBe(404);
		expect(problemOf(unseen).code).toBe(PROJECT_NOT_FOUND);
		expect(roomNames(await detailOf(delivered, delivered.unitA1))).toContain(
			"Sala",
		);
	});
});
