import type { DroppedRoom, Room } from "@bluprint/shared";
import { asc, eq, inArray, sql } from "drizzle-orm";
import type { Database } from "../db/database.module";
import { droppedRoom, room } from "./rooms/room.entity";
import { typologyRoom } from "./typologies/typology.entity";

export async function roomsOfLocations(
	db: Database,
	locationIds: string[],
): Promise<Map<string, Room[]>> {
	const byLocation = new Map(locationIds.map((id) => [id, [] as Room[]]));
	if (locationIds.length === 0) return byLocation;
	const rows = await db
		.select({
			locationId: room.locationId,
			id: room.id,
			name: room.name,
			typologyRoomId: room.typologyRoomId,
			renamed: room.renamed,
		})
		.from(room)
		.leftJoin(typologyRoom, eq(typologyRoom.id, room.typologyRoomId))
		.where(inArray(room.locationId, locationIds))
		.orderBy(
			sql`(${room.typologyRoomId} is null)`,
			sql`coalesce(${typologyRoom.position}, ${room.position})`,
			asc(room.id),
		);
	for (const { locationId, ...entry } of rows) {
		byLocation.get(locationId)?.push(entry);
	}

	return byLocation;
}

export async function droppedRoomsOfLocations(
	db: Database,
	locationIds: string[],
): Promise<Map<string, DroppedRoom[]>> {
	const byLocation = new Map(
		locationIds.map((id) => [id, [] as DroppedRoom[]]),
	);
	if (locationIds.length === 0) return byLocation;
	const rows = await db
		.select({
			locationId: droppedRoom.locationId,
			typologyRoomId: droppedRoom.typologyRoomId,
			name: typologyRoom.name,
		})
		.from(droppedRoom)
		.innerJoin(typologyRoom, eq(typologyRoom.id, droppedRoom.typologyRoomId))
		.where(inArray(droppedRoom.locationId, locationIds))
		.orderBy(asc(typologyRoom.position), asc(typologyRoom.id));
	for (const { locationId, ...entry } of rows) {
		byLocation.get(locationId)?.push(entry);
	}

	return byLocation;
}
