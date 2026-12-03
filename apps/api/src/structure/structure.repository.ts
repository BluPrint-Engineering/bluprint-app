import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import type { DroppedRoom, Room } from "@bluprint/shared";
import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { location } from "./location.entity";
import type {
	LocationRow,
	PlacedLocation,
	PlacedRow,
	SiblingRow,
	StructureRow,
} from "./location-row";
import { droppedRoom, room } from "./rooms/room.entity";
import {
	type LocationChangesRow,
	locationChangesQuery,
} from "./location-changes";
import {
	droppedRoomsOfLocations,
	roomsOfLocations,
} from "./structure-location-rooms";
import { ancestorsFromTop, subtreeOf } from "./structure-walk";
import { typology } from "./typologies/typology.entity";

const INSERT_CHUNK = 1000;

const columns = {
	id: location.id,
	parentId: location.parentId,
	type: location.type,
	name: location.name,
};

const structureColumns = {
	...columns,
	position: location.position,
	typologyId: typology.id,
	typologyName: typology.name,
};

function toStructureRow({
	typologyId,
	typologyName,
	...row
}: LocationRow & {
	position: number;
	typologyId: string | null;
	typologyName: string | null;
}): StructureRow {
	return {
		...row,
		typology:
			typologyId === null || typologyName === null
				? null
				: { id: typologyId, name: typologyName },
	};
}

@Injectable()
export class StructureRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async listByProject(projectId: string): Promise<StructureRow[]> {
		const rows = await this.txHost.tx
			.select(structureColumns)
			.from(location)
			.leftJoin(typology, eq(typology.id, location.typologyId))
			.where(eq(location.projectId, projectId))
			.orderBy(asc(location.position), asc(location.id));

		return rows.map(toStructureRow);
	}

	listForNaming(projectId: string): Promise<LocationRow[]> {
		return this.txHost.tx
			.select(columns)
			.from(location)
			.where(eq(location.projectId, projectId));
	}

	async findIdsInOtherProjects(
		projectId: string,
		ids: string[],
	): Promise<Set<string>> {
		const rows = await this.txHost.tx
			.select({ id: location.id })
			.from(location)
			.where(and(inArray(location.id, ids), ne(location.projectId, projectId)));

		return new Set(rows.map((row) => row.id));
	}

	async insertAll(
		projectId: string,
		locations: PlacedLocation[],
	): Promise<void> {
		for (let start = 0; start < locations.length; start += INSERT_CHUNK) {
			await this.txHost.tx.insert(location).values(
				locations
					.slice(start, start + INSERT_CHUNK)
					.map(({ id, parentId, type, name, position, typologyId }) => ({
						id,
						projectId,
						parentId,
						type,
						name,
						position,
						typologyId: typologyId ?? null,
					})),
			);
		}
	}

	async findRoomIds(ids: string[]): Promise<Set<string>> {
		if (ids.length === 0) return new Set();
		const rows = await this.txHost.tx
			.select({ id: room.id })
			.from(room)
			.where(inArray(room.id, ids));

		return new Set(rows.map((row) => row.id));
	}

	async insertRooms(
		rooms: {
			id: string;
			locationId: string;
			name: string;
			position: number;
			typologyRoomId: string | null;
			renamed: boolean;
		}[],
	): Promise<void> {
		for (let start = 0; start < rooms.length; start += INSERT_CHUNK) {
			await this.txHost.tx
				.insert(room)
				.values(rooms.slice(start, start + INSERT_CHUNK));
		}
	}

	async insertDroppedRooms(
		dropped: { locationId: string; typologyRoomId: string }[],
	): Promise<void> {
		for (let start = 0; start < dropped.length; start += INSERT_CHUNK) {
			await this.txHost.tx
				.insert(droppedRoom)
				.values(dropped.slice(start, start + INSERT_CHUNK));
		}
	}

	listSubtree(projectId: string, rootId: string): Promise<LocationRow[]> {
		return subtreeOf(this.txHost.tx, projectId, rootId);
	}

	async delete(locationId: string): Promise<void> {
		await this.txHost.tx.delete(location).where(eq(location.id, locationId));
	}

	listSiblings(
		projectId: string,
		parentId: string | null,
	): Promise<SiblingRow[]> {
		return this.txHost.tx
			.select({
				id: location.id,
				type: location.type,
				position: location.position,
			})
			.from(location)
			.where(
				and(
					eq(location.projectId, projectId),
					parentId === null
						? isNull(location.parentId)
						: eq(location.parentId, parentId),
				),
			)
			.orderBy(asc(location.position), asc(location.id));
	}

	async setPosition(locationId: string, position: number): Promise<void> {
		await this.txHost.tx
			.update(location)
			.set({ position })
			.where(eq(location.id, locationId));
	}

	async rename(locationId: string, name: string): Promise<void> {
		await this.txHost.tx
			.update(location)
			.set({ name })
			.where(eq(location.id, locationId));
	}

	async find(
		projectId: string,
		locationId: string,
	): Promise<PlacedRow | undefined> {
		const [found] = await this.txHost.tx
			.select({ ...structureColumns, position: location.position })
			.from(location)
			.leftJoin(typology, eq(typology.id, location.typologyId))
			.where(
				and(eq(location.projectId, projectId), eq(location.id, locationId)),
			);

		return found && { ...toStructureRow(found), position: found.position };
	}

	async countLocationChanges(
		projectId: string,
		locationId?: string,
	): Promise<ReadonlyMap<string, number>> {
		const { rows } = await this.txHost.tx.execute<LocationChangesRow>(
			locationChangesQuery(projectId, locationId),
		);

		return new Map(rows.map((row) => [row.location_id, row.n]));
	}

	roomsByLocation(locationIds: string[]): Promise<Map<string, Room[]>> {
		return roomsOfLocations(this.txHost.tx, locationIds);
	}

	droppedRoomsByLocation(
		locationIds: string[],
	): Promise<Map<string, DroppedRoom[]>> {
		return droppedRoomsOfLocations(this.txHost.tx, locationIds);
	}

	async listRooms(locationId: string): Promise<Room[]> {
		return (await this.roomsByLocation([locationId])).get(locationId) ?? [];
	}

	async listDroppedRooms(locationId: string): Promise<DroppedRoom[]> {
		return (
			(await this.droppedRoomsByLocation([locationId])).get(locationId) ?? []
		);
	}

	listChildren(parentId: string): Promise<LocationRow[]> {
		return this.txHost.tx
			.select(columns)
			.from(location)
			.where(eq(location.parentId, parentId))
			.orderBy(asc(location.position), asc(location.id));
	}

	listAncestorsFromTop(
		projectId: string,
		parentId: string,
	): Promise<LocationRow[]> {
		return ancestorsFromTop(this.txHost.tx, projectId, parentId);
	}
}
