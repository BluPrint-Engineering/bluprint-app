import type { TypologyLocationType } from "@bluprint/shared";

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
