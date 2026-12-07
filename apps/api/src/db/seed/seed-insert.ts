import { location } from "../../structure/location.entity";
import type { Database } from "../database.module";
import { insertSeedRooms } from "./seed-insert-rooms";
import {
	insertDisciplines,
	insertTypologies,
	type TypologyIds,
} from "./seed-insert-catalog";
import {
	locationRefKey,
	type SeedAreaRef,
	type SeedStructure,
	type SeedUnitRef,
} from "./seed-structure";

type Insertable = typeof location.$inferInsert;
type SeedDb = Pick<Database, "insert">;
export type RowOwner =
	| { kind: "unit"; ref: SeedUnitRef }
	| { kind: "area"; name: string; tower: string; floor: string };

async function insertLevel(db: SeedDb, rows: Insertable[]): Promise<string[]> {
	if (rows.length === 0) return [];
	const inserted = await db
		.insert(location)
		.values(rows)
		.returning({ id: location.id });
	return inserted.map((row) => row.id);
}

function commonAreaRow(
	projectId: string,
	structure: SeedStructure,
	typologyIds: TypologyIds,
	parentId: string | null,
	ref: SeedAreaRef,
	position: number,
): Insertable {
	const typeName = structure.commonAreaTypologyOf?.(ref);
	return {
		projectId,
		parentId,
		type: "common_area",
		name: ref.name,
		position,
		typologyId: typeName ? typologyIds.get(typeName)!.id : null,
	};
}

async function insertTowerLevels(
	db: SeedDb,
	projectId: string,
	structure: SeedStructure,
	typologyIds: TypologyIds,
): Promise<{
	rootIds: string[];
	floorIds: string[];
	towerAreaIds: string[];
}> {
	const area = (parentId: string | null, ref: SeedAreaRef, position: number) =>
		commonAreaRow(projectId, structure, typologyIds, parentId, ref, position);
	const roots = [
		...structure.towers.map(
			(tower, position) =>
				({
					projectId,
					parentId: null,
					type: "tower",
					name: tower.name,
					position,
				}) satisfies Insertable,
		),
		...(structure.commonAreas ?? []).map((name, i) => area(null, { name }, i)),
	];
	const rootIds = await insertLevel(db, roots);
	const towerIds = rootIds.slice(0, structure.towers.length);
	const floorRows = structure.towers.flatMap((tower, towerIndex) =>
		tower.floors.map(
			(floor, position) =>
				({
					projectId,
					parentId: towerIds[towerIndex]!,
					type: "floor",
					name: floor.name,
					position,
				}) satisfies Insertable,
		),
	);
	const towerAreaRows = structure.towers.flatMap((tower, towerIndex) =>
		(tower.commonAreas ?? []).map((name, i) =>
			area(
				towerIds[towerIndex]!,
				{ tower: tower.name, name },
				tower.floors.length + i,
			),
		),
	);
	return {
		rootIds,
		floorIds: await insertLevel(db, floorRows),
		towerAreaIds: await insertLevel(db, towerAreaRows),
	};
}

function unitAndAreaRows(
	projectId: string,
	structure: SeedStructure,
	typologyIds: TypologyIds,
	floorIds: string[],
): { rows: Insertable[]; owners: RowOwner[] } {
	const placed = structure.towers.flatMap((tower) =>
		tower.floors.map((floor) => ({ tower: tower.name, floor })),
	);
	const rows: Insertable[] = [];
	const owners: RowOwner[] = [];
	for (const [index, { tower, floor }] of placed.entries()) {
		const parentId = floorIds[index]!;
		floor.units.forEach((name, stack) => {
			const ref = { tower, floor: floor.name, name, stack };
			const typeName = structure.typologyOf?.(ref);
			rows.push({
				projectId,
				parentId,
				type: "unit",
				name,
				position: stack,
				typologyId: typeName ? typologyIds.get(typeName)!.id : null,
			});
			owners.push({ kind: "unit", ref });
		});
		(floor.commonAreas ?? []).forEach((name, i) => {
			rows.push(
				commonAreaRow(
					projectId,
					structure,
					typologyIds,
					parentId,
					{
						tower,
						floor: floor.name,
						name,
					},
					floor.units.length + i,
				),
			);
			owners.push({ kind: "area", name, tower, floor: floor.name });
		});
	}
	return { rows, owners };
}

function locationIdsByRef(
	structure: SeedStructure,
	rootIds: string[],
	towerAreaIds: string[],
	unitAndAreaIds: string[],
	owners: RowOwner[],
): Map<string, string> {
	const idsByRef = new Map<string, string>();
	(structure.commonAreas ?? []).forEach((name, i) =>
		idsByRef.set(
			locationRefKey({ name }),
			rootIds[structure.towers.length + i]!,
		),
	);
	structure.towers
		.flatMap((tower) =>
			(tower.commonAreas ?? []).map((name) => ({ tower: tower.name, name })),
		)
		.forEach((ref, i) => idsByRef.set(locationRefKey(ref), towerAreaIds[i]!));
	owners.forEach((owner, index) => {
		const ref =
			owner.kind === "unit"
				? {
						tower: owner.ref.tower,
						floor: owner.ref.floor,
						name: owner.ref.name,
					}
				: { tower: owner.tower, floor: owner.floor, name: owner.name };
		idsByRef.set(locationRefKey(ref), unitAndAreaIds[index]!);
	});
	return idsByRef;
}

export async function insertStructure(
	db: SeedDb,
	projectId: string,
	structure: SeedStructure,
): Promise<void> {
	const typologyIds = await insertTypologies(db, projectId, structure);
	const towers = await insertTowerLevels(db, projectId, structure, typologyIds);
	const units = unitAndAreaRows(
		projectId,
		structure,
		typologyIds,
		towers.floorIds,
	);
	const unitAndAreaIds = await insertLevel(db, units.rows);
	await insertSeedRooms(db, structure, typologyIds, {
		rootIds: towers.rootIds,
		towerAreaIds: towers.towerAreaIds,
		unitAndAreaIds,
		owners: units.owners,
	});
	await insertDisciplines(
		db,
		projectId,
		structure,
		locationIdsByRef(
			structure,
			towers.rootIds,
			towers.towerAreaIds,
			unitAndAreaIds,
			units.owners,
		),
	);
}
