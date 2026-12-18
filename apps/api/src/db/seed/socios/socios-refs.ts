import type { SeedStructure } from "../seed-structure";

export const REF_SEPARATOR = "/";

export interface UnitRef {
	ref: string;
	tower: string;
	floor: string;
	floorNumber: number;
	name: string;
	stack: number;
	typology: string | undefined;
}

export const refOf = (...names: string[]) => names.join(REF_SEPARATOR);

export function units(
	structure: SeedStructure,
	filter: { tower?: string },
): UnitRef[] {
	return structure.towers
		.filter(
			(tower) => filter.tower === undefined || tower.name === filter.tower,
		)
		.flatMap((tower) =>
			tower.floors.flatMap((floor) =>
				floor.units.map((name, stack) => ({
					ref: refOf(tower.name, floor.name, name),
					tower: tower.name,
					floor: floor.name,
					floorNumber: Number.parseInt(floor.name, 10),
					name,
					stack,
					typology: structure.typologyOf?.({
						tower: tower.name,
						floor: floor.name,
						name,
						stack,
					}),
				})),
			),
		);
}

export function locationRefs(structure: SeedStructure): Set<string> {
	return new Set([
		...(structure.commonAreas ?? []),
		...structure.towers.flatMap((tower) => [
			tower.name,
			...(tower.commonAreas ?? []).map((name) => refOf(tower.name, name)),
			...tower.floors.flatMap((floor) => [
				refOf(tower.name, floor.name),
				...floor.units.map((name) => refOf(tower.name, floor.name, name)),
				...(floor.commonAreas ?? []).map((name) =>
					refOf(tower.name, floor.name, name),
				),
			]),
		]),
	]);
}
