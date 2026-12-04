import {
	comparableRoomName,
	LOCATION_ID_TAKEN,
	LOCATION_NAME_TAKEN,
	LOCATION_PARENT_INVALID,
	type NewLocation,
	type NewTypology,
	ROOM_ID_TAKEN,
	type StructureCounts,
	TYPOLOGY_ID_TAKEN,
	TYPOLOGY_KIND_MISMATCH,
	TYPOLOGY_NAME_TAKEN,
	TYPOLOGY_NOT_FOUND,
	TYPOLOGY_ROOM_INVALID,
	usesReservation,
} from "@bluprint/shared";
import { ProblemException } from "../common/problems/problem.exception";
import { nameKey } from "./location-names";
import { canHoldChild } from "./location-pairs";
import type { LocationRow, StoredTypology } from "./location-row";

export interface TypologyIdsInUse {
	typesElsewhere: ReadonlySet<string>;
	storedRooms: ReadonlySet<string>;
}

export interface CreationPlan {
	freshTypologies: NewTypology[];
	fresh: NewLocation[];
	newUsed: number;
	counts: StructureCounts;
}

const idTakenProblem = () =>
	new ProblemException({
		status: 409,
		code: TYPOLOGY_ID_TAKEN,
		detail: "A typology or room id of the request is already taken.",
	});

function planTypologies(
	requested: NewTypology[],
	stored: StoredTypology[],
	inUse: TypologyIdsInUse,
): NewTypology[] {
	const storedIds = new Set(stored.map(({ id }) => id));
	const fresh = requested.filter(({ id }) => !storedIds.has(id));

	const idTaken = ({ id, rooms }: NewTypology) =>
		inUse.typesElsewhere.has(id) ||
		rooms.some((room) => inUse.storedRooms.has(room.id));
	if (fresh.some(idTaken)) throw idTakenProblem();

	const claimed = new Set(stored.map(({ name }) => comparableRoomName(name)));
	const clashes = new Set<string>();
	for (const { name } of fresh) {
		const key = comparableRoomName(name);
		if (claimed.has(key)) clashes.add(name);
		claimed.add(key);
	}
	if (clashes.size > 0) {
		throw new ProblemException({
			status: 409,
			code: TYPOLOGY_NAME_TAKEN,
			detail: "A typology name of the request is already in use.",
			names: [...clashes],
		});
	}

	return fresh;
}

export interface CreationRequest {
	typologies: NewTypology[];
	locations: NewLocation[];
}

export interface StoredTypeRoom {
	id: string;
	typologyId: string;
	name: string;
}

export interface CreationContext {
	locations: LocationRow[];
	typologies: StoredTypology[];
	locationIdsElsewhere: ReadonlySet<string>;
	typologyIdsInUse: TypologyIdsInUse;
	typeRooms: StoredTypeRoom[];
	roomIdsInUse: ReadonlySet<string>;
}

const noTypeRooms: ReadonlyMap<string, string> = new Map();

function assertRoomsFit(
	entry: NewLocation,
	typeRoomNames: ReadonlyMap<string, ReadonlyMap<string, string>>,
	roomIdsInUse: ReadonlySet<string>,
): void {
	if ((entry.rooms ?? []).some(({ id }) => roomIdsInUse.has(id))) {
		throw new ProblemException({
			status: 409,
			code: ROOM_ID_TAKEN,
			detail: "A room id of the request is already taken.",
		});
	}

	if (entry.rooms === undefined) return;
	const expected =
		(entry.typologyId === undefined
			? undefined
			: typeRoomNames.get(entry.typologyId)) ?? noTypeRooms;
	const covered = new Set([
		...entry.rooms.flatMap(({ typologyRoomId }) =>
			typologyRoomId === undefined ? [] : [typologyRoomId],
		),
		...(entry.droppedRooms ?? []),
	]);
	const fits =
		covered.size === expected.size &&
		[...covered].every((id) => expected.has(id)) &&
		entry.rooms.every(
			({ typologyRoomId, renamed, name }) =>
				typologyRoomId === undefined ||
				renamed === true ||
				expected.get(typologyRoomId) === name,
		);
	if (!fits) {
		throw new ProblemException({
			status: 400,
			code: TYPOLOGY_ROOM_INVALID,
			detail:
				"The rooms of a location do not account for every room of its typology, once, under the typology's name unless renamed.",
		});
	}
}

function typeRoomNamesOf(
	storedTypeRooms: StoredTypeRoom[],
	freshTypologies: NewTypology[],
): Map<string, Map<string, string>> {
	const typeRoomNames = new Map<string, Map<string, string>>();
	const typeRooms = [
		...storedTypeRooms,
		...freshTypologies.flatMap(({ id: typologyId, rooms }) =>
			rooms.map(({ id, name }) => ({ id, typologyId, name })),
		),
	];
	for (const { id, typologyId, name } of typeRooms) {
		const names = typeRoomNames.get(typologyId) ?? new Map<string, string>();
		names.set(id, name);
		typeRoomNames.set(typologyId, names);
	}
	return typeRoomNames;
}

function assertLocationIdsFree(
	requested: NewLocation[],
	stored: ReadonlyMap<string, LocationRow>,
	takenElsewhere: ReadonlySet<string>,
): void {
	for (const entry of requested) {
		const existing = stored.get(entry.id);
		if (
			takenElsewhere.has(entry.id) ||
			(existing &&
				(existing.type !== entry.type || existing.parentId !== entry.parentId))
		) {
			throw new ProblemException({
				status: 409,
				code: LOCATION_ID_TAKEN,
				detail: "A location id of the request is already taken.",
			});
		}
	}
}

function placeRequested(
	requested: NewLocation[],
	stored: ReadonlyMap<string, LocationRow>,
	typologyKinds: ReadonlyMap<string, NewLocation["type"]>,
): Map<string, Pick<LocationRow, "type" | "parentId">> {
	const known = new Map<string, Pick<LocationRow, "type" | "parentId">>(stored);
	for (const entry of requested) {
		if (entry.typologyId !== undefined) {
			const kind = typologyKinds.get(entry.typologyId);
			if (kind === undefined) {
				throw new ProblemException({
					status: 400,
					code: TYPOLOGY_NOT_FOUND,
					detail:
						"A location follows a typology that does not exist in the project.",
				});
			}
			if (kind !== entry.type) {
				throw new ProblemException({
					status: 400,
					code: TYPOLOGY_KIND_MISMATCH,
					detail: "A location follows a typology of another kind.",
				});
			}
		}

		const parent = entry.parentId === null ? null : known.get(entry.parentId);
		if (
			parent === undefined ||
			!canHoldChild(parent?.type ?? null, entry.type)
		) {
			throw new ProblemException({
				status: 400,
				code: LOCATION_PARENT_INVALID,
				detail:
					"A location hangs under a parent that does not exist yet or cannot hold its kind.",
			});
		}
		known.set(entry.id, entry);
	}
	return known;
}

function assertFreshNamesFree(
	fresh: NewLocation[],
	inProject: LocationRow[],
	known: ReadonlyMap<string, Pick<LocationRow, "type" | "parentId">>,
): void {
	const claimed = new Set(
		inProject.map((row) => nameKey(row, row.name, known)),
	);
	const clashes = new Set<string>();
	for (const entry of fresh) {
		const key = nameKey(entry, entry.name, known);
		if (claimed.has(key)) clashes.add(entry.name);
		claimed.add(key);
	}
	if (clashes.size > 0) {
		throw new ProblemException({
			status: 409,
			code: LOCATION_NAME_TAKEN,
			detail: "A name of the request is already in use where it would go.",
			names: [...clashes],
		});
	}
}

function countsOf(requested: NewLocation[]): StructureCounts {
	const count = (type: NewLocation["type"]) =>
		requested.filter((entry) => entry.type === type).length;
	return {
		towers: count("tower"),
		floors: count("floor"),
		units: count("unit"),
		commonAreas: count("common_area"),
	};
}

export function planCreation(
	{ typologies: requestedTypologies, locations: requested }: CreationRequest,
	{
		locations: inProject,
		typologies: storedTypologies,
		locationIdsElsewhere: takenElsewhere,
		typologyIdsInUse,
		typeRooms: storedTypeRooms,
		roomIdsInUse,
	}: CreationContext,
): CreationPlan {
	const stored = new Map(inProject.map((row) => [row.id, row]));
	const freshTypologies = planTypologies(
		requestedTypologies,
		storedTypologies,
		typologyIdsInUse,
	);
	const typeRoomNames = typeRoomNamesOf(storedTypeRooms, freshTypologies);
	const typologyKinds = new Map(
		[...freshTypologies, ...storedTypologies].map(({ id, locationType }) => [
			id,
			locationType,
		]),
	);
	assertLocationIdsFree(requested, stored, takenElsewhere);
	const known = placeRequested(requested, stored, typologyKinds);
	const fresh = requested.filter((entry) => !stored.has(entry.id));
	for (const entry of fresh) assertRoomsFit(entry, typeRoomNames, roomIdsInUse);
	assertFreshNamesFree(fresh, inProject, known);
	return {
		freshTypologies,
		fresh,
		newUsed: fresh.filter(({ type }) => usesReservation(type)).length,
		counts: countsOf(requested),
	};
}
