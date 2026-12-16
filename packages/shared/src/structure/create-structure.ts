import { type RefinementCtx, z } from "zod";
import { newDisciplineSchema } from "../disciplines/create-discipline.js";
import { MAX_EXTRA_DISCIPLINES } from "../disciplines/discipline-colors.js";
import {
	MAX_ROOMS_PER_LOCATION,
	MAX_UNITS_PER_FLOOR,
	refuseDroppedRoomsWithoutRooms,
	refuseDroppedRoomsWithoutTypology,
	refuseRepeatedDroppedRoom,
	refuseRepeatedLocationDiscipline,
	refuseRepeatedLocationRoomId,
	refuseRepeatedLocationRoomName,
	refuseRoomsOnWrongKind,
	refuseTooManyRooms,
	refuseTooManyUnitsPerFloor,
	refuseTypologyOfOtherKind,
	refuseTypologyOnUnsupportedKind,
	refuseTypologyRoomKeptAndTaken,
	refuseTypologyRoomWithoutTypology,
} from "./create-structure-location-rules.js";
import {
	refuseRepeatedDisciplineId,
	refuseRepeatedLocationId,
	refuseRepeatedTypologyId,
	refuseRepeatedTypologyRoomId,
	refuseRepeatedTypologyRoomName,
} from "./create-structure-request-rules.js";
import { locationRoomNameSchema } from "./location-rooms.js";
import {
	locationTypeSchema,
	typologyLocationTypeSchema,
} from "./location-type.js";
import { structureCountsSchema } from "./structure.js";
import { roomNameSchema, typologyNameSchema } from "./typology-ref.js";

export { MAX_ROOMS_PER_LOCATION, MAX_UNITS_PER_FLOOR };
export const MAX_LOCATIONS_PER_REQUEST = 5000;
export const LOCATION_NAME_MAX_LENGTH = 60;
export const MAX_TYPOLOGIES_PER_REQUEST = 50;
export const MAX_ROOMS_PER_TYPOLOGY = 50;

export const locationNameSchema = z
	.string()
	.trim()
	.min(1)
	.max(LOCATION_NAME_MAX_LENGTH)
	.meta({
		description: `The location's name, trimmed, 1 to ${LOCATION_NAME_MAX_LENGTH} characters. Unique among its siblings of the same kind, ignoring case and repeated spaces; accents count.`,
		example: "901",
	});

export const tidyLocationName = (name: string) =>
	name.trim().replace(/\s+/g, " ");

export const comparableLocationName = (name: string) =>
	tidyLocationName(name).toLowerCase();

export const sameLocationName = (a: string, b: string) =>
	comparableLocationName(a) === comparableLocationName(b);

export const comparableRoomName = (name: string) =>
	tidyLocationName(name).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export const sameRoomName = (a: string, b: string) =>
	comparableRoomName(a) === comparableRoomName(b);

export const newLocationRoomSchema = z.object({
	id: z.uuid().meta({
		description:
			"The room's id, chosen by the client and kept across retries, so a location that comes back as it was keeps its rooms' ids.",
		example: "0190a000-0000-7000-8000-0000000000b1",
	}),
	name: locationRoomNameSchema,
	typologyRoomId: z.uuid().optional().meta({
		description:
			"The room of the location's typology this one came from. Left out for a room only this location has.",
	}),
	renamed: z.boolean().optional().meta({
		description:
			"Whether the room came from the typology and was renamed in this location. Needs `typologyRoomId`.",
	}),
});

export const newLocationDisciplineSchema = z.object({
	disciplineId: z.uuid().meta({
		description:
			"A discipline of the project, or one listed in `disciplines` of this request. Never General.",
	}),
	applies: z.boolean().meta({
		description:
			"Whether the discipline applies at the location. Stored as an exception only when it differs from the default of the location's kind (ADR 0081).",
	}),
});

export const newLocationSchema = z.object({
	id: z.uuid().meta({
		description:
			"The location's id, chosen by the client and kept across retries: sending it again, in the same project, as the same kind and under the same parent, skips it instead of creating it twice (ADR 0071).",
		example: "0190a000-0000-7000-8000-000000000001",
	}),
	parentId: z.uuid().nullable().meta({
		description:
			"The location it hangs under: one that already exists in the project, or one listed earlier in this request. Null for a tower and a common area of the project itself.",
	}),
	type: locationTypeSchema,
	name: locationNameSchema,
	position: z.int().nonnegative().optional().meta({
		description:
			"Where it sits among the locations under the same parent, in ascending order: a location already at that position moves one place later, with every location after it. Left out, it goes after the last one; the `position` of a location read back puts a removed one back in its place.",
		example: 0,
	}),
	typologyId: z.uuid().optional().meta({
		description:
			"The typology a unit or a common area follows: one of its own kind that already exists in the project or is listed in `typologies` of this request. Without `rooms`, the location is born with the rooms of that typology. Only a unit or a common area takes one; left out, the location has none.",
	}),
	rooms: z
		.array(newLocationRoomSchema)
		.optional()
		.meta({
			description: `The rooms of a unit or a common area in their stored order, at most ${MAX_ROOMS_PER_LOCATION} unless the request is a \`copy\`, so a location removed by mistake comes back as it was and a copy keeps what the original changed. Given, even empty, they are the location's rooms exactly; left out, a location is born with the rooms of its typology, or with none when it follows no typology. A location that follows a typology lists each room of it once, here or in \`droppedRooms\`, and a room of the typology that was not renamed carries the typology's name for it.`,
		}),
	droppedRooms: z.array(z.uuid()).max(MAX_ROOMS_PER_LOCATION).optional().meta({
		description:
			"The rooms of the location's typology that the location took out, by their id in the typology. Only a location with a `typologyId` that lists its `rooms` takes them.",
	}),
	hadContent: z.boolean().optional().meta({
		description:
			"Set when a unit or a common area is put back after a removal that kept its place in the reservation (`withContentIds` of the removal): it comes back marked and takes that place again instead of using a new one. Ignored where the project has no such removed place left, and for a location that already exists.",
	}),
	disciplines: z.array(newLocationDisciplineSchema).optional().meta({
		description:
			"Whether each discipline applies at the location, each discipline at most once, so a copy or a location put back keeps its list. A discipline left out, or the whole field left out, follows the default of the location's kind. Ignored, like the rest of the location, when the location already exists.",
	}),
});

export const newTypologyRoomSchema = z.object({
	id: z.uuid().meta({
		description:
			"The room's id in the typology, chosen by the client like the typology's.",
	}),
	name: roomNameSchema,
});

export const newTypologySchema = z.object({
	id: z.uuid().meta({
		description:
			"The typology's id, chosen by the client and kept across retries: sending it again, in the same project, skips the typology and its rooms instead of creating them twice (ADR 0071).",
		example: "0190a000-0000-7000-8000-0000000000a1",
	}),
	name: typologyNameSchema,
	locationType: typologyLocationTypeSchema,
	rooms: z
		.array(newTypologyRoomSchema)
		.max(MAX_ROOMS_PER_TYPOLOGY)
		.meta({
			description: `The typology's rooms in their stored order, at most ${MAX_ROOMS_PER_TYPOLOGY}.`,
		}),
});

export const createStructureSchema = z
	.object({
		disciplines: z
			.array(newDisciplineSchema)
			.max(MAX_EXTRA_DISCIPLINES)
			.default([])
			.meta({
				description: `The extra disciplines to create before the locations, at most ${MAX_EXTRA_DISCIPLINES}, under the rules of \`POST .../disciplines\`: an id that already belongs to this project is skipped. A location of the request may name them in its \`disciplines\`. Left out, none is created.`,
			}),
		typologies: z
			.array(newTypologySchema)
			.max(MAX_TYPOLOGIES_PER_REQUEST)
			.default([])
			.meta({
				description: `The typologies (*tipologias*) to create with their rooms, at most ${MAX_TYPOLOGIES_PER_REQUEST}. A unit or a common area of \`locations\` may follow one of its own kind. Left out, none is created.`,
			}),
		locations: z
			.array(newLocationSchema)
			.min(1)
			.max(MAX_LOCATIONS_PER_REQUEST)
			.meta({
				description: `The locations to create, parents before their children, at most ${MAX_LOCATIONS_PER_REQUEST} locations and, unless the request is a \`copy\`, ${MAX_UNITS_PER_FLOOR} units under one floor in one request.`,
			}),
		copy: z
			.boolean()
			.optional()
			.meta({
				description: `Whether the request copies locations the project already has (*Duplicar*). A copy repeats what already exists, so neither the ${MAX_UNITS_PER_FLOOR} units under one floor nor the ${MAX_ROOMS_PER_LOCATION} rooms of a location apply to it. Left out means false.`,
			}),
	})
	.superRefine(({ locations, typologies, copy, disciplines }, ctx) => {
		const seenDisciplines = new Set<string>();
		disciplines.forEach(({ id }, index) => {
			refuseRepeatedDisciplineId(ctx, id, index, seenDisciplines);
		});
		refuseTypologies(ctx, typologies);

		const requestedKinds = new Map(
			typologies.map(({ id, locationType }) => [id, locationType]),
		);
		const seenLocations = new Set<string>();
		const seenRoomIds = new Set<string>();
		const unitsPerFloor = new Map<string, number>();
		locations.forEach((entry, index) => {
			refuseRepeatedLocationId(ctx, entry.id, index, seenLocations);
			refuseTypologyOnUnsupportedKind(ctx, entry, index);
			refuseTypologyOfOtherKind(ctx, entry, index, requestedKinds);
			refuseRoomsOnWrongKind(ctx, entry, index);
			refuseDroppedRoomsWithoutTypology(ctx, entry, index);
			refuseDroppedRoomsWithoutRooms(ctx, entry, index);
			refuseTooManyRooms(ctx, entry, index, copy);
			refuseRepeatedLocationDiscipline(ctx, entry, index);
			refuseLocationRooms(ctx, entry, index, seenRoomIds);
			refuseRepeatedDroppedRoom(ctx, entry, index);
			refuseTooManyUnitsPerFloor(ctx, entry, index, copy, unitsPerFloor);
		});
	});

function refuseTypologies(ctx: RefinementCtx, typologies: NewTypology[]) {
	const seenTypologies = new Set<string>();
	const seenRooms = new Set<string>();
	typologies.forEach((typology, typeIndex) => {
		refuseRepeatedTypologyId(ctx, typology.id, typeIndex, seenTypologies);
		const roomNames = new Set<string>();
		typology.rooms.forEach((room, roomIndex) => {
			refuseRepeatedTypologyRoomId(
				ctx,
				room.id,
				typeIndex,
				roomIndex,
				seenRooms,
			);
			refuseRepeatedTypologyRoomName(
				ctx,
				comparableRoomName(room.name),
				typeIndex,
				roomIndex,
				roomNames,
			);
		});
	});
}

function refuseLocationRooms(
	ctx: RefinementCtx,
	entry: NewLocation,
	index: number,
	seenRoomIds: Set<string>,
) {
	const taken = new Set(entry.droppedRooms);
	const roomNames = new Set<string>();
	const kept = new Set<string>();
	entry.rooms?.forEach((room, roomIndex) => {
		refuseRepeatedLocationRoomId(ctx, room.id, index, roomIndex, seenRoomIds);
		refuseRepeatedLocationRoomName(
			ctx,
			comparableRoomName(room.name),
			index,
			roomIndex,
			roomNames,
		);
		refuseTypologyRoomWithoutTypology(ctx, entry, room, index, roomIndex);
		refuseTypologyRoomKeptAndTaken(ctx, room, index, roomIndex, taken, kept);
	});
}

export const createStructureResultSchema = z.object({
	counts: structureCountsSchema.meta({
		description:
			"What the request describes: its towers, floors, units and common areas, the same when the request is sent again and nothing new is created.",
	}),
});

export type NewLocationRoom = z.infer<typeof newLocationRoomSchema>;
export type NewLocationDiscipline = z.infer<typeof newLocationDisciplineSchema>;
export type NewLocation = z.infer<typeof newLocationSchema>;
export type NewTypologyRoom = z.infer<typeof newTypologyRoomSchema>;
export type NewTypology = z.infer<typeof newTypologySchema>;
export type CreateStructure = z.infer<typeof createStructureSchema>;
export type CreateStructureRequest = z.input<typeof createStructureSchema>;
export type CreateStructureResult = z.infer<typeof createStructureResultSchema>;
