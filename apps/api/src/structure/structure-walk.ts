import { sql } from "drizzle-orm";
import type { Database } from "../db/database.module";
import { location } from "./location.entity";
import type { LocationRow } from "./location-row";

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

export async function subtreeOf(
	db: Database,
	projectId: string,
	rootId: string,
): Promise<LocationRow[]> {
	const { rows } = await db.execute<{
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

export async function ancestorsFromTop(
	db: Database,
	projectId: string,
	parentId: string,
): Promise<LocationRow[]> {
	const { rows } = await db.execute<{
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
