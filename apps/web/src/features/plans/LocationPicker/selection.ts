import type { StructureFloor, StructureTower } from "@bluprint/shared";
import { floorNumber } from "@/features/structure/locations/floorLabel";

export type Mark = "all" | "some" | "none";

export function markOf(ids: string[], selected: ReadonlySet<string>): Mark {
	const marked = ids.filter((id) => selected.has(id)).length;
	if (marked === 0) return "none";
	return marked === ids.length ? "all" : "some";
}

export function toggleIds(
	selected: ReadonlySet<string>,
	ids: string[],
): Set<string> {
	const next = new Set(selected);
	const unmark = ids.length > 0 && ids.every((id) => selected.has(id));
	for (const id of ids) {
		if (unmark) next.delete(id);
		else next.add(id);
	}
	return next;
}

export function floorUnitIds(floor: StructureFloor): string[] {
	return floor.units.map((unit) => unit.id);
}

export function columnCount(tower: StructureTower): number {
	return Math.max(0, ...tower.floors.map((floor) => floor.units.length));
}

export function columnUnitIds(tower: StructureTower, column: number): string[] {
	return tower.floors.flatMap((floor) => floor.units[column]?.id ?? []);
}

export function towerUnitIds(tower: StructureTower): string[] {
	return tower.floors.flatMap(floorUnitIds);
}

/** "901" on floor 9 ends in "01"; a floor with no such unit name (a rooftop "C1") does not name the final. */
export function finalLabel(tower: StructureTower, column: number): string {
	let whole: string | undefined;
	for (const floor of [...tower.floors].reverse()) {
		const unit = floor.units[column];
		if (!unit) continue;
		whole ??= unit.name;
		const number = floorNumber(floor.name);
		if (number === undefined) continue;
		const prefix = String(number);
		const rest = unit.name.slice(prefix.length);
		if (unit.name.startsWith(prefix) && rest) return rest;
	}
	return whole ?? String(column + 1);
}

export function originTower(
	towers: StructureTower[],
	origin: string,
): StructureTower | undefined {
	return towers.find(
		(tower) =>
			tower.id === origin ||
			tower.commonAreas.some((area) => area.id === origin) ||
			tower.floors.some(
				(floor) =>
					floor.id === origin ||
					floor.units.some((unit) => unit.id === origin) ||
					floor.commonAreas.some((area) => area.id === origin),
			),
	);
}

/** The name of a marked origin that is not a unit, or undefined when the origin is a unit or unknown. */
export function fixedOriginName(
	towers: StructureTower[],
	projectAreas: { id: string; name: string }[],
	origin: string,
): string | undefined {
	for (const area of projectAreas) if (area.id === origin) return area.name;
	for (const tower of towers) {
		if (tower.id === origin) return tower.name;
		for (const area of tower.commonAreas)
			if (area.id === origin) return area.name;
		for (const floor of tower.floors) {
			if (floor.id === origin) return floor.name;
			for (const area of floor.commonAreas)
				if (area.id === origin) return area.name;
		}
	}
	return undefined;
}
