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

export function batchReach({
	mode,
	tower,
	floor,
	places,
	ownId,
	chosen,
}: {
	mode: LocationBatchMode;
	tower: StructureTower | undefined;
	floor: StructureFloor | undefined;
	places: readonly { id: string }[];
	ownId: string | undefined;
	chosen: ReadonlySet<string>;
}): { targetIds: string[]; target: DisciplineBatch["target"] | undefined } {
	if (mode === "floor") {
		return {
			targetIds: places.map(({ id }) => id),
			target: floor && { type: "floor", locationId: floor.id },
		};
	}
	if (mode === "tower") {
		return {
			targetIds: tower ? placesOfTower(tower).map(({ id }) => id) : [],
			target: tower && { type: "tower", locationId: tower.id },
		};
	}
	const targetIds = [
		...(ownId === undefined ? [] : [ownId]),
		...places.filter(({ id }) => chosen.has(id)).map(({ id }) => id),
	];
	return {
		targetIds,
		target:
			targetIds.length > 0
				? { type: "locations", locationIds: targetIds }
				: undefined,
	};
}
