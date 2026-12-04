import { randomUUID } from "node:crypto";
import {
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	ROOM_NAME_TAKEN,
	TYPOLOGY_ID_TAKEN,
	TYPOLOGY_NAME_TAKEN,
	type Typology,
	typologySchema,
} from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { project } from "../../db/schema";
import { typology } from "./typology.entity";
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
	typeOf,
	patchTypology,
	roomsOf,
	problemOf,
	useTypologiesWorld,
} from "../../../test/typologies-support";

useTypologiesWorld();

describe("POST /api/projects/:id/typologies", () => {
	it("creates a typology with its rooms in the order sent", async () => {
		const w = await world();
		const rooms = [
			{ id: randomUUID(), name: "Quarto" },
			{ id: randomUUID(), name: " Banheiro " },
		];

		const res = await manager.agent.post(path(w, "typologies")).send({
			id: randomUUID(),
			name: "  Tipologia D ",
			rooms,
			locationType: "unit",
		});

		expect(res.status).toBe(201);
		const created = typologySchema.parse(res.body);
		expect(created).toMatchObject({
			name: "Tipologia D",
			locationCount: 0,
			changedLocationCount: 0,
		});
		expect(created.rooms.map(({ name }) => name)).toEqual([
			"Quarto",
			"Banheiro",
		]);
		expect((await typeOf(w, created.id)).rooms).toEqual(created.rooms);
	});

	it("starts without rooms when none are sent", async () => {
		const w = await world();

		const res = await manager.agent
			.post(path(w, "typologies"))
			.send({ id: randomUUID(), name: "Tipologia D", locationType: "unit" });

		expect(res.status).toBe(201);
		expect(typologySchema.parse(res.body).rooms).toEqual([]);
	});

	it("answers the same 201 for the same id and creates nothing the second time", async () => {
		const w = await world();
		const body = {
			id: randomUUID(),
			name: "Tipologia D",
			locationType: "unit",
			rooms: [{ id: randomUUID(), name: "Quarto" }],
		};

		const first = await manager.agent.post(path(w, "typologies")).send(body);
		const again = await manager.agent.post(path(w, "typologies")).send(body);

		expect(again.status).toBe(201);
		expect(again.body).toEqual(first.body);
		expect(await db.$count(typology, eq(typology.projectId, w.projectId))).toBe(
			4,
		);
	});

	it("answers 409 TYPOLOGY_ID_TAKEN for an id or a room id that belongs elsewhere", async () => {
		const w = await world();
		const other = await world();

		const type = await manager.agent
			.post(path(w, "typologies"))
			.send({ id: other.typeA, name: "Tipologia D", locationType: "unit" });
		const roomId = await manager.agent.post(path(w, "typologies")).send({
			id: randomUUID(),
			name: "Tipologia D",
			locationType: "unit",
			rooms: [{ id: other.rooms.sala, name: "Quarto" }],
		});

		expect(type.status).toBe(409);
		expect(problemOf(type).code).toBe(TYPOLOGY_ID_TAKEN);
		expect(roomId.status).toBe(409);
		expect(problemOf(roomId).code).toBe(TYPOLOGY_ID_TAKEN);
	});

	it("answers 409 TYPOLOGY_NAME_TAKEN for a name in use, ignoring case and spacing", async () => {
		const w = await world();

		const res = await manager.agent.post(path(w, "typologies")).send({
			id: randomUUID(),
			name: "  tipologia   a ",
			locationType: "unit",
		});

		expect(res.status).toBe(409);
		expect(problemOf(res)).toMatchObject({
			code: TYPOLOGY_NAME_TAKEN,
			names: ["tipologia   a"],
		});
	});

	it("rejects a typology name differing only by an accent", async () => {
		const w = await world();
		await manager.agent
			.post(path(w, "typologies"))
			.send({ id: randomUUID(), name: "Cobertura Á", locationType: "unit" });
		const res = await manager.agent
			.post(path(w, "typologies"))
			.send({ id: randomUUID(), name: "cobertura a", locationType: "unit" });
		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(TYPOLOGY_NAME_TAKEN);
	});

	it("rejects adding or renaming a location room to an accent variant", async () => {
		const w = await world();
		const added = await manager.agent
			.post(path(w, `locations/${w.typeBUnit}/rooms`))
			.send({ id: randomUUID(), name: "SUITE", locationType: "unit" });
		expect(added.status).toBe(409);
		expect(problemOf(added).code).toBe(ROOM_NAME_TAKEN);
		const quarto = randomUUID();
		await manager.agent
			.post(path(w, `locations/${w.typeBUnit}/rooms`))
			.send({ id: quarto, name: "Quarto", locationType: "unit" });
		const renamed = await manager.agent
			.patch(path(w, `rooms/${quarto}`))
			.send({ name: "suite" });
		expect(renamed.status).toBe(409);
		expect(problemOf(renamed).code).toBe(ROOM_NAME_TAKEN);
		expect(roomNames(await detailOf(w, w.typeBUnit))).toEqual([
			"Suíte",
			"Quarto",
		]);
	});

	it("adopts an own room across accents and keeps the typology spelling", async () => {
		const w = await world();
		const ownId = randomUUID();
		expect(
			(
				await manager.agent
					.post(path(w, `locations/${w.owner}/rooms`))
					.send({ id: ownId, name: "Suite", locationType: "unit" })
			).status,
		).toBe(201);
		const before = await typeOf(w, w.typeA);
		const typeRoomId = randomUUID();
		const updated = await patchTypology(w, w.typeA, {
			rooms: [
				...roomsOf(before),
				{ id: typeRoomId, name: "Suíte" },
				{ id: randomUUID(), name: "Área" },
				{ id: randomUUID(), name: "Aérea" },
			],
		});
		expect(updated.status).toBe(200);
		const detail = await detailOf(w, w.owner);
		expect(detail.rooms.filter((entry) => entry.name === "Suíte")).toEqual([
			expect.objectContaining({ id: ownId, typologyRoomId: typeRoomId }),
		]);
		expect(roomNames(detail)).not.toContain("Suite");
		expect((await typeOf(w, w.typeA)).rooms.map(({ name }) => name)).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Suíte",
			"Área",
			"Aérea",
		]);
	});

	it("rejects room names that differ only by an accent", async () => {
		const w = await world();
		const before = await typeOf(w, w.typeB);
		const res = await patchTypology(w, w.typeB, {
			rooms: [...roomsOf(before), { id: randomUUID(), name: "suite" }],
		});
		expect(res.status).toBe(400);
		expect(problemOf(res).code).toBe("VALIDATION_FAILED");
		expect(await typeOf(w, w.typeB)).toEqual(before);
	});

	it("answers 400 for a repeated room name or id, an empty name and too many rooms", async () => {
		const w = await world();
		const same = randomUUID();
		const send = (body: object) =>
			manager.agent.post(path(w, "typologies")).send(body);

		const names = await send({
			id: randomUUID(),
			name: "D",
			locationType: "unit",
			rooms: [
				{ id: randomUUID(), name: "Quarto" },
				{ id: randomUUID(), name: " quarto" },
			],
		});
		const ids = await send({
			id: randomUUID(),
			name: "D",
			locationType: "unit",
			rooms: [
				{ id: same, name: "Quarto" },
				{ id: same, name: "Sala" },
			],
		});
		const empty = await send({ id: randomUUID(), name: "  " });
		const many = await send({
			id: randomUUID(),
			name: "D",
			locationType: "unit",
			rooms: Array.from({ length: 51 }, (_, index) => ({
				id: randomUUID(),
				name: `Cômodo ${index}`,
			})),
		});

		expect([names.status, ids.status, empty.status, many.status]).toEqual([
			400, 400, 400, 400,
		]);
	});

	it("lets the assistant and the admin create, and hides the project from who cannot see it", async () => {
		const w = await world();

		for (const person of [assistant, admin]) {
			const res = await person.agent.post(path(w, "typologies")).send({
				id: randomUUID(),
				name: `Tipologia de ${person.userId}`,
				locationType: "unit",
			});
			expect(res.status).toBe(201);
		}
		for (const person of [unlinked, outsider]) {
			const res = await person.agent
				.post(path(w, "typologies"))
				.send({ id: randomUUID(), name: "Tipologia D", locationType: "unit" });
			expect(res.status).toBe(404);
			expect(problemOf(res).code).toBe(PROJECT_NOT_FOUND);
		}
	});

	it("answers 409 PROJECT_DELIVERED for a delivered project", async () => {
		const w = await world("delivered");

		const res = await manager.agent
			.post(path(w, "typologies"))
			.send({ id: randomUUID(), name: "Tipologia D", locationType: "unit" });

		expect(res.status).toBe(409);
		expect(problemOf(res).code).toBe(PROJECT_DELIVERED);
	});

	it("moves the project's last activity", async () => {
		const w = await world();
		const before = new Date("2026-01-01T00:00:00Z");
		await db
			.update(project)
			.set({ lastActivityAt: before })
			.where(eq(project.id, w.projectId));

		await manager.agent
			.post(path(w, "typologies"))
			.send({ id: randomUUID(), name: "Tipologia D", locationType: "unit" });

		const [after] = await db
			.select({ lastActivityAt: project.lastActivityAt })
			.from(project)
			.where(eq(project.id, w.projectId));
		expect(after!.lastActivityAt.getTime()).toBeGreaterThan(before.getTime());
	});
});

describe("copying a typology through POST /api/projects/:id/typologies", () => {
	const names = (type: Typology) => type.rooms.map(({ name }) => name);

	const copyOf = (
		original: Typology,
		name: string,
		rooms = roomsOf(original),
		id = randomUUID(),
	) => ({
		id,
		name,
		locationType: original.locationType,
		rooms: rooms.map(({ name: roomName }) => ({
			id: randomUUID(),
			name: roomName,
		})),
	});

	it("creates what the caller checked, not what the original lists now", async () => {
		const w = await world();
		const original = await typeOf(w, w.typeA);
		const shown = copyOf(original, "Tipologia A (cópia)");

		const shortened = await patchTypology(
			w,
			w.typeA,
			{ rooms: roomsOf(original).filter(({ name }) => name !== "Sacada") },
			assistant,
		);
		const res = await manager.agent.post(path(w, "typologies")).send(shown);

		expect(shortened.status).toBe(200);
		expect(res.status).toBe(201);
		const created = typologySchema.parse(res.body);
		expect(names(created)).toEqual(["Sala", "Cozinha", "Sacada"]);
		expect(created).toMatchObject({
			locationType: "unit",
			locationCount: 0,
			changedLocationCount: 0,
		});
		const after = await typeOf(w, w.typeA);
		expect(names(after)).toEqual(["Sala", "Cozinha"]);
		expect(after.locationCount).toBe(3);
	});

	it("stays independent of the original in both directions", async () => {
		const w = await world();
		const original = await typeOf(w, w.typeA);
		const created = typologySchema.parse(
			(
				await manager.agent
					.post(path(w, "typologies"))
					.send(copyOf(original, "Tipologia A (cópia)"))
			).body,
		);

		const grown = await patchTypology(w, created.id, {
			rooms: [...roomsOf(created), { id: randomUUID(), name: "Suíte" }],
		});
		const shrunk = await patchTypology(w, w.typeA, {
			rooms: roomsOf(original).filter(({ name }) => name !== "Cozinha"),
		});

		expect(grown.status).toBe(200);
		expect(shrunk.status).toBe(200);
		expect(names(await typeOf(w, created.id))).toEqual([
			"Sala",
			"Cozinha",
			"Sacada",
			"Suíte",
		]);
		expect(names(await typeOf(w, w.typeA))).toEqual(["Sala", "Sacada"]);
		expect(roomNames(await detailOf(w, w.plain))).toEqual(["Sala", "Sacada"]);
	});

	it("creates one copy when the answer was lost and the same body is sent again", async () => {
		const w = await world();
		const body = copyOf(await typeOf(w, w.typeA), "Tipologia A (cópia)");

		const first = await manager.agent.post(path(w, "typologies")).send(body);
		const again = await manager.agent.post(path(w, "typologies")).send(body);

		expect(again.status).toBe(201);
		expect(again.body).toEqual(first.body);
		expect(await db.$count(typology, eq(typology.projectId, w.projectId))).toBe(
			4,
		);
	});

	it("refuses a name in use in either catalog, ignoring case and spacing", async () => {
		const w = await world();
		const original = await typeOf(w, w.typeA);
		await manager.agent.post(path(w, "typologies")).send({
			id: randomUUID(),
			name: "Hall padrão",
			locationType: "common_area",
			rooms: [{ id: randomUUID(), name: "Hall" }],
		});

		const sameCatalog = await manager.agent
			.post(path(w, "typologies"))
			.send(copyOf(original, "tipologia  a"));
		const otherCatalog = await manager.agent
			.post(path(w, "typologies"))
			.send(copyOf(original, " HALL  padrão "));

		for (const res of [sameCatalog, otherCatalog]) {
			expect(res.status).toBe(409);
			expect(problemOf(res).code).toBe(TYPOLOGY_NAME_TAKEN);
		}
		expect(await db.$count(typology, eq(typology.projectId, w.projectId))).toBe(
			4,
		);
	});

	it("lands a common-area copy in the common-area catalog", async () => {
		const w = await world();
		const hall = typologySchema.parse(
			(
				await manager.agent.post(path(w, "typologies")).send({
					id: randomUUID(),
					name: "Hall padrão",
					locationType: "common_area",
					rooms: [{ id: randomUUID(), name: "Hall" }],
				})
			).body,
		);

		const res = await assistant.agent
			.post(path(w, "typologies"))
			.send(copyOf(hall, "Hall padrão (cópia)"));

		expect(res.status).toBe(201);
		expect(typologySchema.parse(res.body)).toMatchObject({
			locationType: "common_area",
			locationCount: 0,
		});
		expect(names(await typeOf(w, hall.id))).toEqual(["Hall"]);
	});
});
