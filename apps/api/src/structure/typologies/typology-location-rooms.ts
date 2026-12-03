import { and, eq, inArray, sql } from "drizzle-orm";
import { comparableNameSql } from "../../db/comparable-name";
import type { Database } from "../../db/database.module";
import { location } from "../location.entity";
import { room } from "../rooms/room.entity";
import { typologyRoom } from "./typology.entity";

const INSERT_CHUNK = 1000;

const uuidList = (ids: string[]) =>
	sql`array[${sql.join(
		ids.map((id) => sql`${id}::uuid`),
		sql`, `,
	)}]::uuid[]`;

export async function giveLocationsTheirRooms(
	db: Database,
	locations: { id: string; typologyId: string }[],
): Promise<void> {
	if (locations.length === 0) return;
	const typeRooms = await db
		.select({
			id: typologyRoom.id,
			typologyId: typologyRoom.typologyId,
			name: typologyRoom.name,
			position: typologyRoom.position,
		})
		.from(typologyRoom)
		.where(
			inArray(typologyRoom.typologyId, [
				...new Set(locations.map(({ typologyId }) => typologyId)),
			]),
		);

	const rows = locations.flatMap(({ id, typologyId }) =>
		typeRooms
			.filter((typeRoom) => typeRoom.typologyId === typologyId)
			.map((typeRoom) => ({
				locationId: id,
				name: typeRoom.name,
				position: typeRoom.position,
				typologyRoomId: typeRoom.id,
			})),
	);
	for (let start = 0; start < rows.length; start += INSERT_CHUNK) {
		await db.insert(room).values(rows.slice(start, start + INSERT_CHUNK));
	}
}

export async function releaseRoomsOfRemoved(
	db: Database,
	removedIds: string[],
): Promise<string[]> {
	if (removedIds.length === 0) return [];
	await db
		.update(room)
		.set({ typologyRoomId: null, renamed: false })
		.where(
			and(inArray(room.typologyRoomId, removedIds), eq(room.renamed, true)),
		);
	const deleted = await db
		.delete(room)
		.where(inArray(room.typologyRoomId, removedIds))
		.returning({ locationId: room.locationId });

	return deleted.map(({ locationId }) => locationId);
}

export async function findNameClashes(
	db: Database,
	typologyId: string,
	addedIds: string[],
): Promise<string[]> {
	const { rows } = await db.execute<{ name: string }>(sql`
		with followers as (
			select id from ${location} where typology_id = ${typologyId}
		),
		predicted as (
			select r.location_id, tr.name
			from ${room} r
			join ${typologyRoom} tr on tr.id = r.typology_room_id
			where r.location_id in (select id from followers) and not r.renamed
			union all
			select r.location_id, r.name
			from ${room} r
			where r.location_id in (select id from followers)
				and (r.renamed or r.typology_room_id is null)
				and not (
					r.typology_room_id is null
					and exists (
						select 1 from ${typologyRoom} a
						where a.id = any(${uuidList(addedIds)})
							and ${comparableNameSql(sql`a.name`)} = ${comparableNameSql(sql`r.name`)}
					)
				)
			union all
			select u.id, a.name
			from followers u
			cross join ${typologyRoom} a
			where a.id = any(${uuidList(addedIds)})
		)
		select min(name) as name
		from predicted
		group by location_id, ${comparableNameSql(sql`name`)}
		having count(*) > 1
	`);

	return [...new Set(rows.map(({ name }) => name))];
}

export async function renameRoomsInLocations(
	db: Database,
	renamedIds: string[],
): Promise<string[]> {
	if (renamedIds.length === 0) return [];
	const stale = and(
		inArray(room.typologyRoomId, renamedIds),
		eq(room.renamed, false),
		sql`${room.name} <> (select t.name from ${typologyRoom} t where t.id = ${room.typologyRoomId})`,
	);
	await db
		.update(room)
		.set({ name: sql`${room.id}::text` })
		.where(stale);
	const updated = await db
		.update(room)
		.set({
			name: sql`(select t.name from ${typologyRoom} t where t.id = ${room.typologyRoomId})`,
		})
		.where(
			and(
				inArray(room.typologyRoomId, renamedIds),
				eq(room.renamed, false),
				sql`${room.name} = ${room.id}::text`,
			),
		)
		.returning({ locationId: room.locationId });

	return updated.map(({ locationId }) => locationId);
}

export async function adoptOwnRooms(
	db: Database,
	typologyId: string,
	addedIds: string[],
): Promise<string[]> {
	if (addedIds.length === 0) return [];
	const { rows } = await db.execute<{ location_id: string }>(sql`
		update ${room} r
		set typology_room_id = a.id, renamed = false, name = a.name, position = a.position
		from ${typologyRoom} a, ${location} u
		where a.id = any(${uuidList(addedIds)})
			and u.id = r.location_id
			and u.typology_id = ${typologyId}
			and r.typology_room_id is null
			and ${comparableNameSql(sql`r.name`)} = ${comparableNameSql(sql`a.name`)}
		returning r.location_id
	`);

	return rows.map(({ location_id }) => location_id);
}

export async function addRoomsToLocations(
	db: Database,
	typologyId: string,
	addedIds: string[],
): Promise<string[]> {
	if (addedIds.length === 0) return [];
	const { rows } = await db.execute<{ location_id: string }>(sql`
		insert into ${room} (location_id, name, position, typology_room_id)
		select u.id, a.name, a.position, a.id
		from ${location} u
		join ${typologyRoom} a on a.id = any(${uuidList(addedIds)})
		where u.typology_id = ${typologyId}
			and not exists (
				select 1 from ${room} x where x.location_id = u.id and x.typology_room_id = a.id
			)
		returning location_id
	`);

	return rows.map(({ location_id }) => location_id);
}
