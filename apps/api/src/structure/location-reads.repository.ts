import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import type { DroppedRoom, Room } from "@bluprint/shared";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { location } from "./location.entity";
import type { LocationRow } from "./location-row";
import { droppedRoom, room } from "./rooms/room.entity";
import { typologyRoom } from "./typologies/typology.entity";

function toLocationRow(row: {
	id: string;
	parent_id: string | null;
	type: LocationRow["type"];
	name: string;
}): LocationRow {
	return {
		id: row.id,
		parentId: row.parent_id,
		type: row.type,
		name: row.name,
	};
}

@Injectable()
export class LocationReadsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async listSubtree(projectId: string, rootId: string): Promise<LocationRow[]> {
		const { rows } = await this.txHost.tx.execute<{
			id: string;
			parent_id: string | null;
			type: LocationRow["type"];
			name: string;
		}>(sql`
			with recursive subtree as (
				select ${location.id} as id, ${location.parentId} as parent_id, ${location.type} as type, ${location.name} as name
				from ${location}
				where ${location.id} = ${rootId} and ${location.projectId} = ${projectId}
				union all
				select l.id, l.parent_id, l.type, l.name
				from ${location} l
				join subtree on l.parent_id = subtree.id
			)
			select id, parent_id, type, name from subtree
		`);

		return rows.map(toLocationRow);
	}

	async listAncestorsFromTop(
		projectId: string,
		parentId: string,
	): Promise<LocationRow[]> {
		const { rows } = await this.txHost.tx.execute<{
			id: string;
			parent_id: string | null;
			type: LocationRow["type"];
			name: string;
		}>(sql`
			with recursive chain as (
				select ${location.id} as id, ${location.parentId} as parent_id, ${location.type} as type, ${location.name} as name, 0 as depth
				from ${location}
				where ${location.id} = ${parentId} and ${location.projectId} = ${projectId}
				union all
				select l.id, l.parent_id, l.type, l.name, chain.depth + 1
				from ${location} l
				join chain on l.id = chain.parent_id
			)
			select id, parent_id, type, name from chain order by depth desc
		`);

		return rows.map(toLocationRow);
	}

	async roomsByLocation(locationIds: string[]): Promise<Map<string, Room[]>> {
		const byLocation = new Map(locationIds.map((id) => [id, [] as Room[]]));
		if (locationIds.length === 0) return byLocation;
		const rows = await this.txHost.tx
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

	async droppedRoomsByLocation(
		locationIds: string[],
	): Promise<Map<string, DroppedRoom[]>> {
		const byLocation = new Map(
			locationIds.map((id) => [id, [] as DroppedRoom[]]),
		);
		if (locationIds.length === 0) return byLocation;
		const rows = await this.txHost.tx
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

	async listRooms(locationId: string): Promise<Room[]> {
		return (await this.roomsByLocation([locationId])).get(locationId) ?? [];
	}

	async listDroppedRooms(locationId: string): Promise<DroppedRoom[]> {
		return (
			(await this.droppedRoomsByLocation([locationId])).get(locationId) ?? []
		);
	}
}
