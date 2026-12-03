import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { type NewTypology } from "@bluprint/shared";
import { and, asc, count, eq, inArray, ne, sql } from "drizzle-orm";
import { comparableNameSql } from "../../db/comparable-name";
import { DatabaseAdapter } from "../../db/database.module";
import { location } from "../location.entity";
import { room } from "../rooms/room.entity";
import { locationChangesQuery } from "../location-changes";
import type { StoredTypology } from "../location-row";
import { typology, typologyRoom } from "./typology.entity";
import * as locationRooms from "./typology-location-rooms";

const INSERT_CHUNK = 1000;

export interface TypeRoomValue {
	id: string;
	name: string;
	position: number;
}

export interface TypologyUsageRow extends Record<string, unknown> {
	typology_id: string;
	locations: number;
	changed: number;
}

export interface RoomNameUsageRow extends Record<string, unknown> {
	key: string;
	name: string;
	uses: number;
	oldest_id: string;
}

@Injectable()
export class TypologiesRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	list(projectId: string): Promise<StoredTypology[]> {
		return this.txHost.tx
			.select({
				id: typology.id,
				name: typology.name,
				locationType: typology.locationType,
				version: typology.version,
			})
			.from(typology)
			.where(eq(typology.projectId, projectId))
			.orderBy(asc(typology.id));
	}

	listRooms(
		projectId: string,
	): Promise<{ id: string; typologyId: string; name: string }[]> {
		return this.txHost.tx
			.select({
				id: typologyRoom.id,
				typologyId: typologyRoom.typologyId,
				name: typologyRoom.name,
			})
			.from(typologyRoom)
			.innerJoin(typology, eq(typology.id, typologyRoom.typologyId))
			.where(eq(typology.projectId, projectId))
			.orderBy(asc(typologyRoom.position), asc(typologyRoom.id));
	}

	async listRoomNameUsage(projectId: string): Promise<RoomNameUsageRow[]> {
		const { rows } = await this.txHost.tx.execute<RoomNameUsageRow>(sql`
			select ${comparableNameSql(sql`name`)} as key, name, count(*)::int as uses, min(id::text) as oldest_id
			from (
				select ${typologyRoom.name} as name, ${typologyRoom.id} as id
				from ${typologyRoom}
				inner join ${typology} on ${typology.id} = ${typologyRoom.typologyId}
				where ${typology.projectId} = ${projectId}
				union all
				select ${room.name} as name, ${room.id} as id
				from ${room}
				inner join ${location} on ${location.id} = ${room.locationId}
				where ${location.projectId} = ${projectId}
			) used
			group by key, name
		`);

		return rows;
	}

	async countLocationsByTypology(
		projectId: string,
	): Promise<Map<string, { locations: number; changed: number }>> {
		const { rows } = await this.txHost.tx.execute<TypologyUsageRow>(sql`
			with changes as (${locationChangesQuery(projectId)})
			select l.typology_id, count(*)::int as locations, count(changes.location_id)::int as changed
			from ${location} l
			left join changes on changes.location_id = l.id
			where l.project_id = ${projectId} and l.typology_id is not null
			group by l.typology_id
		`);

		return new Map(
			rows.map((row) => [
				row.typology_id,
				{ locations: row.locations, changed: row.changed },
			]),
		);
	}

	async findIdsInOtherProjects(
		projectId: string,
		ids: string[],
	): Promise<Set<string>> {
		if (ids.length === 0) return new Set();
		const rows = await this.txHost.tx
			.select({ id: typology.id })
			.from(typology)
			.where(and(inArray(typology.id, ids), ne(typology.projectId, projectId)));

		return new Set(rows.map((row) => row.id));
	}

	async findRoomIds(ids: string[]): Promise<Set<string>> {
		if (ids.length === 0) return new Set();
		const rows = await this.txHost.tx
			.select({ id: typologyRoom.id })
			.from(typologyRoom)
			.where(inArray(typologyRoom.id, ids));

		return new Set(rows.map((row) => row.id));
	}

	async insertAll(projectId: string, typologies: NewTypology[]): Promise<void> {
		if (typologies.length === 0) return;
		await this.txHost.tx.insert(typology).values(
			typologies.map(({ id, name, locationType }) => ({
				id,
				projectId,
				name,
				locationType,
			})),
		);

		const rooms = typologies.flatMap(({ id, rooms }) =>
			rooms.map((entry, position) => ({
				id: entry.id,
				typologyId: id,
				name: entry.name,
				position,
			})),
		);
		for (let start = 0; start < rooms.length; start += INSERT_CHUNK) {
			await this.txHost.tx
				.insert(typologyRoom)
				.values(rooms.slice(start, start + INSERT_CHUNK));
		}
	}

	giveLocationsTheirRooms(
		locations: { id: string; typologyId: string }[],
	): Promise<void> {
		return locationRooms.giveLocationsTheirRooms(this.txHost.tx, locations);
	}

	async find(
		projectId: string,
		typologyId: string,
	): Promise<StoredTypology | undefined> {
		const [found] = await this.txHost.tx
			.select({
				id: typology.id,
				name: typology.name,
				locationType: typology.locationType,
				version: typology.version,
			})
			.from(typology)
			.where(
				and(eq(typology.id, typologyId), eq(typology.projectId, projectId)),
			);

		return found;
	}

	async nameInUse(
		projectId: string,
		name: string,
		exceptTypologyId?: string,
	): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: typology.id })
			.from(typology)
			.where(
				and(
					eq(typology.projectId, projectId),
					sql`${comparableNameSql(typology.name)} = ${comparableNameSql(sql`${name}::text`)}`,
					exceptTypologyId ? ne(typology.id, exceptTypologyId) : undefined,
				),
			);

		return found !== undefined;
	}

	async rename(typologyId: string, name: string): Promise<void> {
		await this.txHost.tx
			.update(typology)
			.set({ name })
			.where(eq(typology.id, typologyId));
	}

	async bumpVersion(typologyId: string): Promise<void> {
		await this.txHost.tx
			.update(typology)
			.set({ version: sql`${typology.version} + 1` })
			.where(eq(typology.id, typologyId));
	}

	async countLocations(typologyId: string): Promise<number> {
		const [found] = await this.txHost.tx
			.select({ locations: count() })
			.from(location)
			.where(eq(location.typologyId, typologyId));

		return found?.locations ?? 0;
	}

	async delete(typologyId: string): Promise<void> {
		await this.txHost.tx.delete(typology).where(eq(typology.id, typologyId));
	}

	async roomsOf(typologyId: string): Promise<{ id: string; name: string }[]> {
		return this.txHost.tx
			.select({ id: typologyRoom.id, name: typologyRoom.name })
			.from(typologyRoom)
			.where(eq(typologyRoom.typologyId, typologyId))
			.orderBy(asc(typologyRoom.position), asc(typologyRoom.id));
	}

	async locationIdsOf(typologyId: string): Promise<string[]> {
		const rows = await this.txHost.tx
			.select({ id: location.id })
			.from(location)
			.where(eq(location.typologyId, typologyId));

		return rows.map(({ id }) => id);
	}

	releaseRoomsOfRemoved(removedIds: string[]): Promise<string[]> {
		return locationRooms.releaseRoomsOfRemoved(this.txHost.tx, removedIds);
	}

	async deleteRooms(ids: string[]): Promise<void> {
		if (ids.length === 0) return;
		await this.txHost.tx
			.delete(typologyRoom)
			.where(inArray(typologyRoom.id, ids));
	}

	async updateRooms(rooms: TypeRoomValue[]): Promise<void> {
		if (rooms.length === 0) return;
		const ids = rooms.map(({ id }) => id);
		await this.txHost.tx
			.update(typologyRoom)
			.set({ name: sql`${typologyRoom.id}::text` })
			.where(inArray(typologyRoom.id, ids));
		await this.txHost.tx.execute(sql`
			update ${typologyRoom} as t
			set name = v.name, position = v.position
			from (values ${sql.join(
				rooms.map(
					({ id, name, position }) =>
						sql`(${id}::uuid, ${name}::text, ${position}::int)`,
				),
				sql`, `,
			)}) as v(id, name, position)
			where t.id = v.id
		`);
	}

	async insertRooms(typologyId: string, rooms: TypeRoomValue[]): Promise<void> {
		if (rooms.length === 0) return;
		await this.txHost.tx
			.insert(typologyRoom)
			.values(rooms.map((entry) => ({ ...entry, typologyId })));
	}

	findNameClashes(typologyId: string, addedIds: string[]): Promise<string[]> {
		return locationRooms.findNameClashes(this.txHost.tx, typologyId, addedIds);
	}

	renameRoomsInLocations(renamedIds: string[]): Promise<string[]> {
		return locationRooms.renameRoomsInLocations(this.txHost.tx, renamedIds);
	}

	adoptOwnRooms(typologyId: string, addedIds: string[]): Promise<string[]> {
		return locationRooms.adoptOwnRooms(this.txHost.tx, typologyId, addedIds);
	}

	addRoomsToLocations(
		typologyId: string,
		addedIds: string[],
	): Promise<string[]> {
		return locationRooms.addRoomsToLocations(
			this.txHost.tx,
			typologyId,
			addedIds,
		);
	}
}
