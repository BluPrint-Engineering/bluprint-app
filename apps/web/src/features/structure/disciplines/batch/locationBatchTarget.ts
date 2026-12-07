import type {
	DisciplineBatch,
	LocationDetail,
	StructureFloor,
	StructureTower,
} from "@bluprint/shared";

export type LocationBatchMode = "locations" | "floor" | "tower";

export const placesOf = (floor: StructureFloor | undefined) =>
	floor ? [...floor.units, ...floor.commonAreas] : [];

const placesOfTower = (tower: StructureTower) => [
	...tower.floors.flatMap(placesOf),
	...tower.commonAreas,
];

export function opening(from: LocationDetail) {
	const parent = from.ancestors.at(-1);
	const onFloor = from.type === "floor" ? from : parent;
	const floorId = onFloor?.type === "floor" ? onFloor.id : undefined;
	const towerId =
		from.type === "tower"
			? from.id
			: from.ancestors.find((ancestor) => ancestor.type === "tower")?.id;
	const leaf = from.type === "unit" || from.type === "common_area";
	const mode: LocationBatchMode =
		from.type === "floor"
			? "floor"
			: from.type === "tower"
				? "tower"
				: "locations";
	const own = leaf && floorId === undefined;

	return {
		mode,
		towerId,
		floorId,
		own,
		chosen:
			leaf && floorId !== undefined ? new Set([from.id]) : new Set<string>(),
	};
}

export function targetIdsOf(
	mode: LocationBatchMode,
	tower: StructureTower | undefined,
	floor: StructureFloor | undefined,
	marked: readonly string[],
): string[] {
	if (mode === "floor") return placesOf(floor).map(({ id }) => id);
	if (mode === "tower") {
		return tower ? placesOfTower(tower).map(({ id }) => id) : [];
	}
	return [...marked];
}

export function targetOf(
	mode: LocationBatchMode,
	tower: StructureTower | undefined,
	floor: StructureFloor | undefined,
	targetIds: string[],
): DisciplineBatch["target"] | undefined {
	if (mode === "floor") return floor && { type: "floor", locationId: floor.id };
	if (mode === "tower") return tower && { type: "tower", locationId: tower.id };
	return targetIds.length > 0
		? { type: "locations", locationIds: targetIds }
		: undefined;
}
