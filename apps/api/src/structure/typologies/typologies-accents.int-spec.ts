import { randomUUID } from "node:crypto";
import { location } from "../location.entity";
import { namePairs } from "../name-pairs";
import { room } from "../rooms/room.entity";
import { typology, typologyRoom } from "./typology.entity";
import {
	db,
	world,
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
