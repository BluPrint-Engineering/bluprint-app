import { droppedRoom, room } from "../../structure/rooms/room.entity";
import type { Database } from "../database.module";
import type { TypologyIds } from "./seed-insert-catalog";
import type { RowOwner } from "./seed-insert";
import {
	locationRefKey,
	type SeedAreaRef,
	type SeedRoomChanges,
	type SeedStructure,
} from "./seed-structure";

const CHUNK = 2000;

function* inChunks<T>(rows: T[]): Generator<T[]> {
	for (let start = 0; start < rows.length; start += CHUNK) {
		yield rows.slice(start, start + CHUNK);
	}
}

function pushFollowedRooms(
	roomRows: (typeof room.$inferInsert)[],
	droppedRows: (typeof droppedRoom.$inferInsert)[],
	locationId: string,
	typologyIds: TypologyIds,
	typeName: string | undefined,
	change: SeedRoomChanges | undefined,
): void {
	const typed = typeName ? typologyIds.get(typeName) : undefined;
	let position = 0;
	for (const [typeRoomName, typologyRoomId] of typed?.rooms ?? []) {
		if (change?.droppedRooms?.includes(typeRoomName)) {
			droppedRows.push({ locationId, typologyRoomId });
			continue;
		}
		const renamedTo = change?.renamedRooms?.[typeRoomName];
		roomRows.push({
			locationId,
			name: renamedTo ?? typeRoomName,
			position: position++,
			typologyRoomId,
			renamed: renamedTo !== undefined,
		});
	}
	for (const name of change?.addedRooms ?? []) {
		roomRows.push({ locationId, name, position: position++ });
	}
}

function pushAreaRooms(
	roomRows: (typeof room.$inferInsert)[],
	droppedRows: (typeof droppedRoom.$inferInsert)[],
	structure: SeedStructure,
	typologyIds: TypologyIds,
	locationId: string,
	ref: SeedAreaRef,
): void {
	const typeName = structure.commonAreaTypologyOf?.(ref);
	if (typeName === undefined) {
		(structure.commonAreaRooms?.[ref.name] ?? []).forEach((name, position) =>
			roomRows.push({ locationId, name, position }),
		);
		return;
	}
	pushFollowedRooms(
		roomRows,
		droppedRows,
		locationId,
		typologyIds,
		typeName,
		structure.commonAreaChanges?.find(
			(candidate) => locationRefKey(candidate.area) === locationRefKey(ref),
		),
	);
}

export async function insertSeedRooms(
	db: Pick<Database, "insert">,
	structure: SeedStructure,
	typologyIds: TypologyIds,
	placed: {
		rootIds: string[];
		towerAreaIds: string[];
		unitAndAreaIds: string[];
		owners: RowOwner[];
	},
): Promise<void> {
	const roomRows: (typeof room.$inferInsert)[] = [];
	const droppedRows: (typeof droppedRoom.$inferInsert)[] = [];
	(structure.commonAreas ?? []).forEach((name, i) =>
		pushAreaRooms(
			roomRows,
			droppedRows,
			structure,
			typologyIds,
			placed.rootIds[structure.towers.length + i]!,
			{ name },
		),
	);
	structure.towers
		.flatMap((tower) =>
			(tower.commonAreas ?? []).map((name) => ({ tower: tower.name, name })),
		)
		.forEach((ref, i) =>
			pushAreaRooms(
				roomRows,
				droppedRows,
				structure,
				typologyIds,
				placed.towerAreaIds[i]!,
				ref,
			),
		);
	placed.owners.forEach((owner, index) => {
		const locationId = placed.unitAndAreaIds[index]!;
		if (owner.kind === "area") {
			pushAreaRooms(roomRows, droppedRows, structure, typologyIds, locationId, {
				tower: owner.tower,
				floor: owner.floor,
				name: owner.name,
			});
			return;
		}
		pushFollowedRooms(
			roomRows,
			droppedRows,
			locationId,
			typologyIds,
			structure.typologyOf?.(owner.ref),
			structure.unitChanges?.find(
				(candidate) =>
					candidate.tower === owner.ref.tower &&
					candidate.unit === owner.ref.name,
			),
		);
	});
	for (const chunk of inChunks(roomRows)) await db.insert(room).values(chunk);
	for (const chunk of inChunks(droppedRows)) {
		await db.insert(droppedRoom).values(chunk);
	}
}
