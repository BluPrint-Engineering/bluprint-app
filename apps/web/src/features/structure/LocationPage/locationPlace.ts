import type { LocationDetail, Structure } from "@bluprint/shared";

export function locationPlace(location: LocationDetail, structure: Structure) {
	const tower =
		location.type === "tower"
			? structure.towers.find((candidate) => candidate.id === location.id)
			: undefined;
	const floorTower =
		location.type === "floor"
			? structure.towers.find((candidate) =>
					candidate.floors.some((each) => each.id === location.id),
				)
			: undefined;
	const floor = floorTower?.floors.find((each) => each.id === location.id);
	const missing =
		(location.type === "tower" && !tower) ||
		(location.type === "floor" && (!floor || !floorTower));
	const towerName =
		structure.towers.length > 1
			? (tower?.name ??
				location.ancestors.find((ancestor) => ancestor.type === "tower")?.name)
			: undefined;
	return { tower, floorTower, floor, missing, towerName };
}
