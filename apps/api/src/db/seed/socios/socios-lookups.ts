import { eq } from "drizzle-orm";
import { discipline } from "../../../disciplines/discipline.entity";
import { location } from "../../../structure/location.entity";
import { room } from "../../../structure/rooms/room.entity";
import type { Database } from "../../database.module";
import { refOf } from "./socios-refs";

export interface ProjectLookups {
	locationIdOf: (ref: string) => string;
	roomIdOf: (locationId: string, roomName: string) => string;
	disciplineIdOf: (name: string) => string;
}

export async function readLookups(
	db: Pick<Database, "select">,
	projectId: string,
): Promise<ProjectLookups> {
	const locations = await db
		.select({
			id: location.id,
			parentId: location.parentId,
			name: location.name,
		})
		.from(location)
		.where(eq(location.projectId, projectId));
	const byId = new Map(locations.map((row) => [row.id, row]));
	const pathOf = (id: string): string[] => {
		const row = byId.get(id)!;
		return row.parentId === null
			? [row.name]
			: [...pathOf(row.parentId), row.name];
	};
	const idsByRef = new Map(
		locations.map((row) => [refOf(...pathOf(row.id)), row.id]),
	);

	const rooms = await db
		.select({ id: room.id, locationId: room.locationId, name: room.name })
		.from(room)
		.innerJoin(location, eq(location.id, room.locationId))
		.where(eq(location.projectId, projectId));
	const roomIds = new Map(
		rooms.map((row) => [`${row.locationId}|${row.name}`, row.id]),
	);

	const disciplines = await db
		.select({ id: discipline.id, name: discipline.name })
		.from(discipline)
		.where(eq(discipline.projectId, projectId));
	const disciplineIds = new Map(disciplines.map((row) => [row.name, row.id]));

	const found = <T>(map: Map<string, T>, key: string, what: string): T => {
		const value = map.get(key);
		if (value === undefined) {
			throw new Error(
				`The seed refers to ${what} "${key}", which the project does not have.`,
			);
		}
		return value;
	};
	return {
		locationIdOf: (ref) => found(idsByRef, ref, "the location"),
		roomIdOf: (locationId, roomName) =>
			found(roomIds, `${locationId}|${roomName}`, "the room"),
		disciplineIdOf: (name) => found(disciplineIds, name, "the discipline"),
	};
}
