import { EXTRA_DISCIPLINE_COLORS } from "@bluprint/shared";
import { sql } from "drizzle-orm";
import { discipline } from "../../disciplines/discipline.entity";
import { locationDiscipline } from "../../disciplines/location-disciplines/location-discipline.entity";
import {
	typology,
	typologyRoom,
} from "../../structure/typologies/typology.entity";
import type { Database } from "../database.module";
import { locationRefKey, type SeedStructure } from "./seed-structure";

export type TypologyIds = Map<
	string,
	{ id: string; rooms: Map<string, string> }
>;

export async function insertTypologies(
	db: Pick<Database, "insert">,
	projectId: string,
	structure: SeedStructure,
): Promise<TypologyIds> {
	const created: TypologyIds = new Map();
	for (const seed of structure.typologies ?? []) {
		const [inserted] = await db
			.insert(typology)
			.values({
				projectId,
				name: seed.name,
				locationType: seed.locationType ?? "unit",
			})
			.returning({ id: typology.id });
		const insertedRooms =
			seed.rooms.length === 0
				? []
				: await db
						.insert(typologyRoom)
						.values(
							seed.rooms.map((name, position) => ({
								typologyId: inserted!.id,
								name,
								position,
							})),
						)
						.returning({ id: typologyRoom.id });
		created.set(seed.name, {
			id: inserted!.id,
			rooms: new Map(
				seed.rooms.map((name, i) => [name, insertedRooms[i]!.id] as const),
			),
		});
	}
	return created;
}

export async function insertDisciplines(
	db: Pick<Database, "insert">,
	projectId: string,
	structure: SeedStructure,
	idsByRef: Map<string, string>,
): Promise<void> {
	for (const [index, seed] of (structure.disciplines ?? []).entries()) {
		const [inserted] = await db
			.insert(discipline)
			.values({
				projectId,
				name: seed.name,
				color: EXTRA_DISCIPLINE_COLORS[index]!,
				type: "extra",
				hasOwnPlan: seed.hasOwnPlan ?? false,
				appliesEverywhere: seed.appliesEverywhere,
				createdAt: sql`clock_timestamp()`,
			})
			.returning({ id: discipline.id });
		const exceptions = [
			...(seed.turnedOn ?? []).map((ref) => ({ ref, applies: true })),
			...(seed.turnedOff ?? []).map((ref) => ({ ref, applies: false })),
		];
		if (exceptions.length === 0) continue;
		await db.insert(locationDiscipline).values(
			exceptions.map(({ ref, applies }) => ({
				locationId: idsByRef.get(locationRefKey(ref))!,
				disciplineId: inserted!.id,
				projectId,
				applies,
			})),
		);
	}
}
