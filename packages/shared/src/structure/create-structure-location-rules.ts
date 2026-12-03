import type { z } from "zod";
import type { NewLocation } from "./create-structure.js";
import { refuse } from "./create-structure-request-rules.js";
import { followsTypologies } from "./location-type.js";

type Ctx = z.core.$RefinementCtx;

export const MAX_UNITS_PER_FLOOR = 30;
export const MAX_ROOMS_PER_LOCATION = 200;

export const refuseTypologyOnWrongKind = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
	requestedKinds: Map<string, string>,
) => {
	if (entry.typologyId === undefined) return;
	const path = ["locations", index, "typologyId"];
	if (!followsTypologies(entry.type)) {
		refuse(ctx, path, "Only a unit or a common area follows a typology.");
		return;
	}
	const requestedKind = requestedKinds.get(entry.typologyId);
	if (requestedKind !== undefined && requestedKind !== entry.type) {
		refuse(ctx, path, "A location follows a typology of its own kind.");
	}
};

export const refuseRoomsOnWrongKind = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	if (
		entry.rooms !== undefined &&
		entry.type !== "unit" &&
		entry.type !== "common_area"
	) {
		refuse(
			ctx,
			["locations", index, "rooms"],
			"Only a unit or a common area holds rooms.",
		);
	}
};

export const refuseDroppedRoomsWithoutTypology = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	if (entry.droppedRooms !== undefined && entry.typologyId === undefined) {
		refuse(
			ctx,
			["locations", index, "droppedRooms"],
			"Only a location that follows a typology takes rooms out.",
		);
	}
};

export const refuseDroppedRoomsWithoutRooms = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	if (entry.droppedRooms !== undefined && entry.rooms === undefined) {
		refuse(
			ctx,
			["locations", index, "droppedRooms"],
			"A location lists the rooms it took out only with its rooms.",
		);
	}
};

export const refuseTooManyRooms = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
	copy: boolean | undefined,
) => {
	if (!copy && (entry.rooms?.length ?? 0) > MAX_ROOMS_PER_LOCATION) {
		refuse(
			ctx,
			["locations", index, "rooms"],
			`A location takes at most ${MAX_ROOMS_PER_LOCATION} rooms per request.`,
		);
	}
};

export const refuseRepeatedLocationDiscipline = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	const named = new Set<string>();
	entry.disciplines?.forEach(({ disciplineId }, disciplineIndex) => {
		if (named.has(disciplineId)) {
			refuse(
				ctx,
				["locations", index, "disciplines", disciplineIndex],
				"A location lists the same discipline twice.",
			);
		}
		named.add(disciplineId);
	});
};

export const refuseRepeatedLocationRoomId = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
	seenRoomIds: Set<string>,
) => {
	entry.rooms?.forEach((room, roomIndex) => {
		if (seenRoomIds.has(room.id)) {
			refuse(
				ctx,
				["locations", index, "rooms", roomIndex, "id"],
				"Two rooms in the request share an id.",
			);
		}
		seenRoomIds.add(room.id);
	});
};

export const refuseRepeatedLocationRoomName = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
	comparable: (name: string) => string,
) => {
	const seen = new Set<string>();
	entry.rooms?.forEach((room, roomIndex) => {
		const name = comparable(room.name);
		if (seen.has(name)) {
			refuse(
				ctx,
				["locations", index, "rooms", roomIndex, "name"],
				"A location lists the same room name twice.",
			);
		}
		seen.add(name);
	});
};

export const refuseTypologyRoomWithoutTypology = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	entry.rooms?.forEach((room, roomIndex) => {
		const fromType = room.typologyRoomId !== undefined;
		if (
			(room.renamed && !fromType) ||
			(fromType && entry.typologyId === undefined)
		) {
			refuse(
				ctx,
				["locations", index, "rooms", roomIndex, "typologyRoomId"],
				"A room that follows the typology needs a location that follows one.",
			);
		}
	});
};

export const refuseTypologyRoomKeptAndTaken = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	const taken = new Set(entry.droppedRooms);
	const kept = new Set<string>();
	entry.rooms?.forEach((room, roomIndex) => {
		if (room.typologyRoomId === undefined) return;
		if (kept.has(room.typologyRoomId) || taken.has(room.typologyRoomId)) {
			refuse(
				ctx,
				["locations", index, "rooms", roomIndex, "typologyRoomId"],
				"A room of the typology is either kept or taken out, once.",
			);
		}
		kept.add(room.typologyRoomId);
	});
};

export const refuseRepeatedDroppedRoom = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
) => {
	if (
		entry.droppedRooms &&
		new Set(entry.droppedRooms).size !== entry.droppedRooms.length
	) {
		refuse(
			ctx,
			["locations", index, "droppedRooms"],
			"A room of the typology is taken out once.",
		);
	}
};

export const refuseTooManyUnitsPerFloor = (
	ctx: Ctx,
	entry: NewLocation,
	index: number,
	copy: boolean | undefined,
	unitsPerFloor: Map<string, number>,
) => {
	if (copy || entry.type !== "unit" || entry.parentId === null) return;
	const units = (unitsPerFloor.get(entry.parentId) ?? 0) + 1;
	unitsPerFloor.set(entry.parentId, units);
	if (units === MAX_UNITS_PER_FLOOR + 1) {
		refuse(
			ctx,
			["locations", index, "parentId"],
			`A floor takes at most ${MAX_UNITS_PER_FLOOR} units per request.`,
		);
	}
};
