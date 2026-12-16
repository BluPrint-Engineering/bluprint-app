import {
	comparableLocationName,
	LOCATION_NAME_MAX_LENGTH,
	type StructureFloor,
	type StructureTower,
} from "@bluprint/shared";
import { floorNumber, highestFloorNumber } from "@/utils/floorLabel";
import type { DuplicateSource } from "./duplicate";

function renumbered(
	name: string,
	from: number | undefined,
	to: number | undefined,
): string | undefined {
	if (from === undefined || to === undefined) return undefined;
	const prefix = String(from);
	if (!name.startsWith(prefix) || name.length === prefix.length) {
		return undefined;
	}
	const result = `${to}${name.slice(prefix.length)}`;
	return result.length <= LOCATION_NAME_MAX_LENGTH ? result : undefined;
}

export function floorNumbers(
	tower: StructureTower,
	floor: StructureFloor,
	name: string,
): { from: number | undefined; to: number } {
	return {
		from: floorNumber(floor.name),
		to:
			floorNumber(name) ??
			(highestFloorNumber(tower.floors.map((each) => each.name)) ?? 0) + 1,
	};
}

export function renumberedUnitNames(
	source: DuplicateSource,
	name: string,
): Set<string> {
	if (source.type !== "floor") return new Set();
	const { from, to } = floorNumbers(source.tower, source.floor, name);
	return new Set(
		source.floor.units.flatMap((unit) => {
			const result = renumbered(unit.name, from, to);
			return result === undefined ? [] : [result];
		}),
	);
}

export function copiedUnitName(
	name: string,
	from: number | undefined,
	to: number | undefined,
	taken: ReadonlySet<string>,
): string {
	const byFloor = renumbered(name, from, to);
	if (byFloor !== undefined) return byFloor;
	for (let copy = 1; ; copy++) {
		const suffix = ` cópia ${copy}`;
		const base = name
			.slice(0, LOCATION_NAME_MAX_LENGTH - suffix.length)
			.trimEnd();
		const candidate = `${base}${suffix}`;
		if (!taken.has(comparableLocationName(candidate))) return candidate;
	}
}
