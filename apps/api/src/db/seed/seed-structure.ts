import {
	EXTRA_DISCIPLINE_COLORS,
	type TypologyLocationType,
} from "@bluprint/shared";
import { sql } from "drizzle-orm";
import { discipline } from "../../disciplines/discipline.entity";
import { locationDiscipline } from "../../disciplines/location-discipline.entity";
import { location } from "../../structure/location.entity";
import { droppedRoom, room } from "../../structure/rooms/room.entity";
import {
	typology,
	typologyRoom,
} from "../../structure/typologies/typology.entity";
import type { Database } from "../database.module";

export interface SeedTypology {
	name: string;
	rooms: string[];
	locationType?: TypologyLocationType;
}

export interface SeedUnitRef {
	tower: string;
	floor: string;
	name: string;
	stack: number;
}

export interface SeedRoomChanges {
	addedRooms?: string[];
	droppedRooms?: string[];
	renamedRooms?: Record<string, string>;
}

export interface SeedUnitChange extends SeedRoomChanges {
	tower: string;
	unit: string;
}

export interface SeedAreaRef {
	tower?: string;
	floor?: string;
	name: string;
}

export interface SeedCommonAreaChange extends SeedRoomChanges {
	area: SeedAreaRef;
}

export interface SeedFloor {
	name: string;
	units: string[];
	commonAreas?: string[];
}

export interface SeedTower {
	name: string;
	floors: SeedFloor[];
	commonAreas?: string[];
}

export interface SeedLocationRef {
	tower: string;
	floor?: string;
	name: string;
}

export interface SeedDiscipline {
	name: string;
	appliesEverywhere: boolean;
	turnedOn?: SeedLocationRef[];
	turnedOff?: SeedLocationRef[];
}

export interface SeedStructure {
	towers: SeedTower[];
	commonAreas?: string[];
	typologies?: SeedTypology[];
	typologyOf?: (unit: SeedUnitRef) => string | undefined;
	unitChanges?: SeedUnitChange[];
	commonAreaRooms?: Record<string, string[]>;
	commonAreaTypologyOf?: (area: SeedAreaRef) => string | undefined;
	commonAreaChanges?: SeedCommonAreaChange[];
	disciplines?: SeedDiscipline[];
}

export const locationRefKey = ({ tower, floor, name }: SeedAreaRef) =>
	JSON.stringify([tower ?? null, floor ?? null, name]);

export function commonAreasOf(structure: SeedStructure): SeedAreaRef[] {
	return [
		...(structure.commonAreas ?? []).map((name) => ({ name })),
		...structure.towers.flatMap((tower) => [
			...(tower.commonAreas ?? []).map((name) => ({ tower: tower.name, name })),
			...tower.floors.flatMap((floor) =>
				(floor.commonAreas ?? []).map((name) => ({
					tower: tower.name,
					floor: floor.name,
					name,
				})),
			),
		]),
	];
}

export function referableLocations(
	structure: SeedStructure,
): SeedLocationRef[] {
	return structure.towers.flatMap((tower) => [
		...(tower.commonAreas ?? []).map((name) => ({ tower: tower.name, name })),
		...tower.floors.flatMap((floor) =>
			[...floor.units, ...(floor.commonAreas ?? [])].map((name) => ({
				tower: tower.name,
				floor: floor.name,
				name,
			})),
		),
	]);
}

export function sameTypology(
	name: string,
	rooms: string[],
): Pick<SeedStructure, "typologies" | "typologyOf"> {
	return { typologies: [{ name, rooms }], typologyOf: () => name };
}

export function countUnits(structure: SeedStructure | undefined): number {
	return (
		structure?.towers.reduce(
			(sum, tower) =>
				sum + tower.floors.reduce((n, floor) => n + floor.units.length, 0),
			0,
		) ?? 0
	);
}

export function countUsed(structure: SeedStructure | undefined): number {
	const commonAreas =
		(structure?.commonAreas?.length ?? 0) +
		(structure?.towers.reduce(
			(sum, tower) =>
				sum +
				(tower.commonAreas?.length ?? 0) +
				tower.floors.reduce(
					(n, floor) => n + (floor.commonAreas?.length ?? 0),
					0,
				),
			0,
		) ?? 0);

	return countUnits(structure) + commonAreas;
}

export function floorName(number: number): string {
	return `${number}º andar`;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export function unitNames(
	floor: number,
	count: number,
	numbering: "digits" | "letters",
): string[] {
	return Array.from({ length: count }, (_, i) =>
		numbering === "letters"
			? `${floor}${LETTERS[i]}`
			: `${floor}${String(i + 1).padStart(2, "0")}`,
	);
}

export function numberedFloors(options: {
	from: number;
	to: number;
	unitsPerFloor: number;
	numbering?: "digits" | "letters";
	hall?: boolean;
}): SeedFloor[] {
	const {
		from,
		to,
		unitsPerFloor,
		numbering = "digits",
		hall = false,
	} = options;

	return Array.from({ length: to - from + 1 }, (_, i) => {
		const number = from + i;
		return {
			name: floorName(number),
			units: unitNames(number, unitsPerFloor, numbering),
			...(hall ? { commonAreas: ["Hall"] } : {}),
		};
	});
}

type Insertable = typeof location.$inferInsert;

export async function insertStructure(
	db: Pick<Database, "insert">,
	projectId: string,
	structure: SeedStructure,
): Promise<void> {
	const insertLevel = async (rows: Insertable[]): Promise<string[]> => {
		if (rows.length === 0) return [];
		const inserted = await db
			.insert(location)
			.values(rows)
			.returning({ id: location.id });
		return inserted.map((row) => row.id);
	};

	const typologyIds = await insertTypologies(db, projectId, structure);

	const area = (
		parentId: string | null,
		ref: SeedAreaRef,
		position: number,
	) => {
		const typeName = structure.commonAreaTypologyOf?.(ref);
		return {
			projectId,
			parentId,
			type: "common_area",
			name: ref.name,
			position,
			typologyId: typeName ? typologyIds.get(typeName)!.id : null,
		} satisfies Insertable;
	};

	const roots = [
		...structure.towers.map(
			(tower, position) =>
				({
					projectId,
					parentId: null,
					type: "tower",
					name: tower.name,
					position,
				}) satisfies Insertable,
		),
		...(structure.commonAreas ?? []).map((name, i) => area(null, { name }, i)),
	];
	const rootIds = await insertLevel(roots);
	const towerIds = rootIds.slice(0, structure.towers.length);

	const floorRows = structure.towers.flatMap((tower, towerIndex) =>
		tower.floors.map(
			(floor, position) =>
				({
					projectId,
					parentId: towerIds[towerIndex]!,
					type: "floor",
					name: floor.name,
					position,
				}) satisfies Insertable,
		),
	);
	const towerAreaRows = structure.towers.flatMap((tower, towerIndex) =>
		(tower.commonAreas ?? []).map((name, i) =>
			area(
				towerIds[towerIndex]!,
				{ tower: tower.name, name },
				tower.floors.length + i,
			),
		),
	);
	const floorIds = await insertLevel(floorRows);
	const towerAreaIds = await insertLevel(towerAreaRows);

	const placed = structure.towers.flatMap((tower) =>
		tower.floors.map((floor) => ({ tower: tower.name, floor })),
	);

	const unitAndAreaRows: Insertable[] = [];
	const rowOwners: (
		| { kind: "unit"; ref: SeedUnitRef }
		| { kind: "area"; name: string; tower: string; floor: string }
	)[] = [];
	for (const [index, { tower, floor }] of placed.entries()) {
		const parentId = floorIds[index]!;
		floor.units.forEach((name, stack) => {
			const ref = { tower, floor: floor.name, name, stack };
			const typeName = structure.typologyOf?.(ref);
			unitAndAreaRows.push({
				projectId,
				parentId,
				type: "unit",
				name,
				position: stack,
				typologyId: typeName ? typologyIds.get(typeName)!.id : null,
			} satisfies Insertable);
			rowOwners.push({ kind: "unit", ref });
		});
		(floor.commonAreas ?? []).forEach((name, i) => {
			unitAndAreaRows.push(
				area(
					parentId,
					{ tower, floor: floor.name, name },
					floor.units.length + i,
				),
			);
			rowOwners.push({ kind: "area", name, tower, floor: floor.name });
		});
	}
	const unitAndAreaIds = await insertLevel(unitAndAreaRows);

	const roomRows: (typeof room.$inferInsert)[] = [];
	const droppedRows: (typeof droppedRoom.$inferInsert)[] = [];
	const addFollowedRooms = (
		locationId: string,
		typeName: string | undefined,
		change: SeedRoomChanges | undefined,
	) => {
		const typed = typeName ? typologyIds.get(typeName) : undefined;
		let position = 0;
		for (const [typeRoomName, typologyRoomId] of typed?.rooms ?? []) {
			if (change?.droppedRooms?.includes(typeRoomName)) {
				droppedRows.push({ locationId, typologyRoomId });
				continue;
			}
			const renamedTo = change?.renamedRooms?.[typeRoomName];
			roomRows.push({
				locationId,
				name: renamedTo ?? typeRoomName,
				position: position++,
				typologyRoomId,
				renamed: renamedTo !== undefined,
			});
		}
		for (const name of change?.addedRooms ?? []) {
			roomRows.push({ locationId, name, position: position++ });
		}
	};
	const addAreaRooms = (locationId: string, ref: SeedAreaRef) => {
		const typeName = structure.commonAreaTypologyOf?.(ref);
		if (typeName === undefined) {
			(structure.commonAreaRooms?.[ref.name] ?? []).forEach((name, position) =>
				roomRows.push({ locationId, name, position }),
			);
			return;
		}
		addFollowedRooms(
			locationId,
			typeName,
			structure.commonAreaChanges?.find(
				(candidate) => locationRefKey(candidate.area) === locationRefKey(ref),
			),
		);
	};
	(structure.commonAreas ?? []).forEach((name, i) =>
		addAreaRooms(rootIds[structure.towers.length + i]!, { name }),
	);
	structure.towers
		.flatMap((tower) =>
			(tower.commonAreas ?? []).map((name) => ({ tower: tower.name, name })),
		)
		.forEach((ref, i) => addAreaRooms(towerAreaIds[i]!, ref));
	rowOwners.forEach((owner, index) => {
		const locationId = unitAndAreaIds[index]!;
		if (owner.kind === "area") {
			addAreaRooms(locationId, {
				tower: owner.tower,
				floor: owner.floor,
				name: owner.name,
			});
			return;
		}
		addFollowedRooms(
			locationId,
			structure.typologyOf?.(owner.ref),
			structure.unitChanges?.find(
				(candidate) =>
					candidate.tower === owner.ref.tower &&
					candidate.unit === owner.ref.name,
			),
		);
	});
	for (const chunk of inChunks(roomRows)) await db.insert(room).values(chunk);
	for (const chunk of inChunks(droppedRows)) {
		await db.insert(droppedRoom).values(chunk);
	}

	const idsByRef = new Map<string, string>();
	structure.towers
		.flatMap((tower) =>
			(tower.commonAreas ?? []).map((name) => ({ tower: tower.name, name })),
		)
		.forEach((ref, i) => idsByRef.set(locationRefKey(ref), towerAreaIds[i]!));
	rowOwners.forEach((owner, index) => {
		const ref =
			owner.kind === "unit"
				? {
						tower: owner.ref.tower,
						floor: owner.ref.floor,
						name: owner.ref.name,
					}
				: { tower: owner.tower, floor: owner.floor, name: owner.name };
		idsByRef.set(locationRefKey(ref), unitAndAreaIds[index]!);
	});
	await insertDisciplines(db, projectId, structure, idsByRef);
}

async function insertDisciplines(
	db: Pick<Database, "insert">,
	projectId: string,
	structure: SeedStructure,
	idsByRef: Map<string, string>,
): Promise<void> {
	for (const [index, seed] of (structure.disciplines ?? []).entries()) {
		const [inserted] = await db
			.insert(discipline)
			.values({
				projectId,
				name: seed.name,
				color: EXTRA_DISCIPLINE_COLORS[index]!,
				type: "extra",
				hasOwnPlan: false,
				appliesEverywhere: seed.appliesEverywhere,
				createdAt: sql`clock_timestamp()`,
			})
			.returning({ id: discipline.id });
		const exceptions = [
			...(seed.turnedOn ?? []).map((ref) => ({ ref, applies: true })),
			...(seed.turnedOff ?? []).map((ref) => ({ ref, applies: false })),
		];
		if (exceptions.length === 0) continue;
		await db.insert(locationDiscipline).values(
			exceptions.map(({ ref, applies }) => ({
				locationId: idsByRef.get(locationRefKey(ref))!,
				disciplineId: inserted!.id,
				projectId,
				applies,
			})),
		);
	}
}

async function insertTypologies(
	db: Pick<Database, "insert">,
	projectId: string,
	structure: SeedStructure,
): Promise<Map<string, { id: string; rooms: Map<string, string> }>> {
	const created = new Map<string, { id: string; rooms: Map<string, string> }>();
	for (const seed of structure.typologies ?? []) {
		const [inserted] = await db
			.insert(typology)
			.values({
				projectId,
				name: seed.name,
				locationType: seed.locationType ?? "unit",
			})
			.returning({ id: typology.id });
		const insertedRooms =
			seed.rooms.length === 0
				? []
				: await db
						.insert(typologyRoom)
						.values(
							seed.rooms.map((name, position) => ({
								typologyId: inserted!.id,
								name,
								position,
							})),
						)
						.returning({ id: typologyRoom.id });
		created.set(seed.name, {
			id: inserted!.id,
			rooms: new Map(
				seed.rooms.map((name, i) => [name, insertedRooms[i]!.id] as const),
			),
		});
	}
	return created;
}

const CHUNK = 2000;

function* inChunks<T>(rows: T[]): Generator<T[]> {
	for (let start = 0; start < rows.length; start += CHUNK) {
		yield rows.slice(start, start + CHUNK);
	}
}
