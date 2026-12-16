import type {
	Structure,
	StructureFloor,
	StructureTower,
	StructureUnit,
	SubtreeRooms,
} from "@bluprint/shared";
import { highestFloorNumber } from "@/utils/floorLabel";
import { nextTowerName, nextUnitName } from "./naming";

export type DuplicateSource =
	| { type: "tower"; tower: StructureTower }
	| { type: "floor"; tower: StructureTower; floor: StructureFloor }
	| {
			type: "unit";
			tower: StructureTower;
			floor: StructureFloor;
			unit: StructureUnit;
	  };

export type DuplicateKind = DuplicateSource["type"];

export function findDuplicateSource(
	structure: Structure,
	type: DuplicateKind,
	id: string,
): DuplicateSource | undefined {
	for (const tower of structure.towers) {
		if (type === "tower" && tower.id === id) return { type, tower };
		for (const floor of tower.floors) {
			if (type === "floor" && floor.id === id) return { type, tower, floor };
			const unit = floor.units.find((each) => each.id === id);
			if (type === "unit" && unit) return { type, tower, floor, unit };
		}
	}
	return undefined;
}

export function sourceName(source: DuplicateSource): string {
	switch (source.type) {
		case "tower":
			return source.tower.name;
		case "floor":
			return source.floor.name;
		case "unit":
			return source.unit.name;
	}
}

const reserveUsedByFloor = (floor: StructureFloor) =>
	floor.units.length + floor.commonAreas.length;

export function reserveUsedByCopy(source: DuplicateSource): number {
	switch (source.type) {
		case "tower":
			return source.tower.floors.reduce(
				(sum, floor) => sum + reserveUsedByFloor(floor),
				source.tower.commonAreas.length,
			);
		case "floor":
			return reserveUsedByFloor(source.floor);
		case "unit":
			return 1;
	}
}

export class StaleCopyError extends Error {
	constructor() {
		super("The structure read for the copy no longer matches the cached one.");
	}
}

export function locationIdsCopied(source: DuplicateSource): string[] {
	const ofFloor = (floor: StructureFloor) => [
		floor.id,
		...floor.units.map(({ id }) => id),
		...floor.commonAreas.map(({ id }) => id),
	];
	switch (source.type) {
		case "tower":
			return [
				source.tower.id,
				...source.tower.floors.flatMap(ofFloor),
				...source.tower.commonAreas.map(({ id }) => id),
			];
		case "floor":
			return ofFloor(source.floor);
		case "unit":
			return [source.unit.id];
	}
}

export function assertCopyMatches(
	source: DuplicateSource,
	below: SubtreeRooms,
): void {
	const expected = new Set(locationIdsCopied(source));
	const read = below.locations.map(({ id }) => id);
	if (read.length !== expected.size || read.some((id) => !expected.has(id))) {
		throw new StaleCopyError();
	}
}

export function locationsCopied(source: DuplicateSource): number {
	const ofFloor = (floor: StructureFloor) =>
		1 + floor.units.length + floor.commonAreas.length;
	switch (source.type) {
		case "tower":
			return source.tower.floors.reduce(
				(sum, floor) => sum + ofFloor(floor),
				1 + source.tower.commonAreas.length,
			);
		case "floor":
			return ofFloor(source.floor);
		case "unit":
			return 1;
	}
}

export function suggestedCopyName(
	source: DuplicateSource,
	structure: Structure,
): string {
	switch (source.type) {
		case "tower":
			return nextTowerName(structure.towers.map(({ name }) => name));
		case "floor": {
			const top = highestFloorNumber(
				source.tower.floors.map(({ name }) => name),
			);
			return top === undefined ? "" : `${top + 1}º andar`;
		}
		case "unit":
			return nextUnitName(
				source.floor.name,
				source.floor.units.map(({ name }) => name),
				source.tower.floors.flatMap((floor) =>
					floor.units.map(({ name }) => name),
				),
			);
	}
}
