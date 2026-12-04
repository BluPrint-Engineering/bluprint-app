import { randomUUID } from "node:crypto";
import { ROOM_NAME_TAKEN, TYPOLOGY_NAME_TAKEN } from "@bluprint/shared";
import { location } from "../location.entity";
import { namePairs } from "../name-pairs";
import { room } from "../rooms/room.entity";
import { typology, typologyRoom } from "./typology.entity";
import {
	db,
	manager,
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

describe("accent names across one project", () => {
	it("preserves accent-distinct names and rejects accent duplicates in the unique indexes", async () => {
		const w = await world();
		const typeB = await typeOf(w, w.typeB);
		const repeated = await patchTypology(w, w.typeB, {
			rooms: [...roomsOf(typeB), { id: randomUUID(), name: "suite" }],
		});
		expect(repeated.status).toBe(400);
		expect(problemOf(repeated).code).toBe("VALIDATION_FAILED");
		expect(await typeOf(w, w.typeB)).toEqual(typeB);

		await expect(
			db
				.insert(typologyRoom)
				.values({ typologyId: w.typeB, name: "suite", position: 10 }),
		).rejects.toThrow();
		await expect(
			db
				.insert(room)
				.values({ locationId: w.typeBUnit, name: "suite", position: 10 }),
		).rejects.toThrow();
		expect(roomNames(await detailOf(w, w.typeBUnit))).toContain("Suíte");
		await expect(
			db.insert(location).values([
				{ projectId: w.projectId, type: "tower", name: "Torre Á", position: 1 },
				{ projectId: w.projectId, type: "tower", name: "Torre A", position: 2 },
			]),
		).rejects.toThrow();
		await expect(
			db.insert(location).values({
				projectId: w.projectId,
				type: "tower",
				name: "Torre Á",
				position: 1,
			}),
		).resolves.toBeDefined();
	});
});

describe("accent comparison in unique indexes", () => {
	it.each(namePairs)(
		"compares %j and %j as same: %s",
		async (first, second, same) => {
			const w = await world();
			const [type] = await db
				.insert(typology)
				.values({ projectId: w.projectId, name: first, locationType: "unit" })
				.returning();
			const otherType = db
				.insert(typology)
				.values({ projectId: w.projectId, name: second, locationType: "unit" });
			if (same) await expect(otherType).rejects.toThrow();
			else await expect(otherType).resolves.toBeDefined();

			await db
				.insert(typologyRoom)
				.values({ typologyId: type!.id, name: first, position: 0 });
			const otherTypeRoom = db
				.insert(typologyRoom)
				.values({ typologyId: type!.id, name: second, position: 1 });
			if (same) await expect(otherTypeRoom).rejects.toThrow();
			else await expect(otherTypeRoom).resolves.toBeDefined();

			await db
				.insert(room)
				.values({ locationId: w.plain, name: first, position: 10 });
			const otherRoom = db
				.insert(room)
				.values({ locationId: w.plain, name: second, position: 11 });
			if (same) await expect(otherRoom).rejects.toThrow();
			else await expect(otherRoom).resolves.toBeDefined();
		},
	);
});

describe("POST /api/projects/:id/typologies", () => {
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
});
