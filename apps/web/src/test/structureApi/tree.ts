import type {
	CreateStructureRequest,
	LocationRef,
	MoveDirection,
	RemovedCounts,
	Structure,
	StructureFloor,
	StructureTower,
} from "@bluprint/shared";

export type Reply = Promise<Response> | Response;

export type Named = { id: string; name: string };

export function everyNode(
	structure: Structure,
): (Named & { type: LocationRef["type"] })[] {
	return [
		...structure.commonAreas.map((a) => ({
			...a,
			type: "common_area" as const,
		})),
		...structure.towers.flatMap((t) => [
			{ ...t, type: "tower" as const },
			...t.commonAreas.map((a) => ({ ...a, type: "common_area" as const })),
			...t.floors.flatMap((f) => [
				{ ...f, type: "floor" as const },
				...f.commonAreas.map((a) => ({ ...a, type: "common_area" as const })),
				...f.units.map((u) => ({ ...u, type: "unit" as const })),
			]),
		]),
	];
}

export function recount(structure: Structure) {
	const floors = structure.towers.flatMap((t) => t.floors);
	structure.counts = {
		towers: structure.towers.length,
		floors: floors.length,
		units: floors.reduce((sum, f) => sum + f.units.length, 0),
		commonAreas: everyNode(structure).filter((n) => n.type === "common_area")
			.length,
	};
}

export function applyCreation(
	structure: Structure,
	body: CreateStructureRequest,
) {
	for (const entry of body.locations) {
		const { id, name, parentId } = entry;
		if (entry.type === "tower") {
			structure.towers.push({ id, name, floors: [], commonAreas: [] });
		} else if (entry.type === "floor") {
			const parent = structure.towers.find((t) => t.id === parentId);
			parent?.floors.push({
				id,
				name,
				position: entry.position ?? parent.floors.length,
				units: [],
				commonAreas: [],
			});
		} else if (entry.type === "unit") {
			structure.towers
				.flatMap((t) => t.floors)
				.find((f) => f.id === parentId)
				?.units.push({ id, name, typology: null, changes: 0 });
		} else if (parentId === null) {
			structure.commonAreas.push({ id, name, typology: null });
		} else {
			const parent =
				structure.towers.find((t) => t.id === parentId) ??
				structure.towers
					.flatMap((t) => t.floors)
					.find((f) => f.id === parentId);
			parent?.commonAreas.push({ id, name, typology: null });
		}
	}
	recount(structure);
}

export function locationsUnder(structure: Structure, id: string): string[] {
	const ids = (nodes: { id: string }[]) => nodes.map((node) => node.id);
	const ofFloor = (floor: StructureFloor) => [
		floor.id,
		...ids(floor.units),
		...ids(floor.commonAreas),
	];
	for (const tower of structure.towers) {
		if (tower.id === id) {
			return [
				tower.id,
				...tower.floors.flatMap(ofFloor),
				...ids(tower.commonAreas),
			];
		}
		for (const floor of tower.floors) {
			if (floor.id === id) return ofFloor(floor);
		}
	}
	const leaves = [
		...ids(structure.commonAreas),
		...structure.towers.flatMap((tower) => [
			...ids(tower.commonAreas),
			...tower.floors.flatMap((floor) => [
				...ids(floor.units),
				...ids(floor.commonAreas),
			]),
		]),
	];
	return leaves.includes(id) ? [id] : [];
}

export function removeNode(
	structure: Structure,
	id: string,
): RemovedCounts | undefined {
	const counts = { floors: 0, units: 0, commonAreas: 0 };
	const area = () => {
		counts.commonAreas += 1;
	};
	const unit = () => {
		counts.units += 1;
	};
	const floorOf = (node: { id: string }) => {
		const f = node as StructureFloor;
		counts.floors += 1;
		counts.units += f.units.length;
		counts.commonAreas += f.commonAreas.length;
	};
	const towerOf = (node: { id: string }) => {
		const t = node as StructureTower;
		t.floors.forEach(floorOf);
		counts.commonAreas += t.commonAreas.length;
	};
	const holders: { list: { id: string }[]; tally: (node: never) => void }[] = [
		{ list: structure.towers, tally: towerOf },
		{ list: structure.commonAreas, tally: area },
		...structure.towers.flatMap((t) => [
			{ list: t.floors, tally: floorOf },
			{ list: t.commonAreas, tally: area },
			...t.floors.flatMap((f) => [
				{ list: f.units, tally: unit },
				{ list: f.commonAreas, tally: area },
			]),
		]),
	];

	for (const { list, tally } of holders) {
		const at = list.findIndex((node) => node.id === id);
		if (at < 0) continue;
		(tally as (node: { id: string }) => void)(list[at] as { id: string });
		list.splice(at, 1);
		recount(structure);
		return counts;
	}
	return undefined;
}

export function moveNode(
	structure: Structure,
	id: string,
	direction: MoveDirection,
) {
	const lists: { id: string }[][] = [
		structure.towers,
		structure.commonAreas,
		...structure.towers.flatMap((t) => [
			t.floors,
			t.commonAreas,
			...t.floors.flatMap((f) => [f.units, f.commonAreas]),
		]),
	];
	const list = lists.find((candidate) => candidate.some((n) => n.id === id));
	if (!list) return;
	const at = list.findIndex((n) => n.id === id);
	const isFloor = structure.towers.some((t) => t.floors === list);
	const to = at + ((direction === "up") === isFloor ? 1 : -1);
	const other = list[to];
	const node = list[at];
	if (!other || !node) return;
	list[to] = node;
	list[at] = other;
}
