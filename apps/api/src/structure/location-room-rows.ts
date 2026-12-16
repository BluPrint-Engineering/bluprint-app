import type { NewLocation } from "@bluprint/shared";

export const roomRows = (fresh: NewLocation[]) =>
	fresh.flatMap(({ id: locationId, rooms }) =>
		(rooms ?? []).map((entry, position) => ({
			id: entry.id,
			locationId,
			name: entry.name,
			position,
			typologyRoomId: entry.typologyRoomId ?? null,
			renamed: entry.renamed ?? false,
		})),
	);

export const droppedRoomRows = (fresh: NewLocation[]) =>
	fresh.flatMap(({ id: locationId, droppedRooms }) =>
		(droppedRooms ?? []).map((typologyRoomId) => ({
			locationId,
			typologyRoomId,
		})),
	);
