import type { LocationDetail, Structure } from "@bluprint/shared";
import { useState } from "react";
import {
	opening,
	placesOf,
	targetIdsOf,
	targetOf,
} from "./locationBatchTarget";

export function useLocationBatchPlace(
	structure: Structure,
	from: LocationDetail,
) {
	const [start] = useState(() => opening(from));
	const [mode, setMode] = useState(start.mode);
	const [selected, setSelected] = useState({
		towerId: start.towerId,
		floorId: start.floorId,
	});
	const [chosen, setChosen] = useState<ReadonlySet<string>>(start.chosen);
	const [includeOwn, setIncludeOwn] = useState(start.own);

	const { towers } = structure;
	const tower = towers.find(({ id }) => id === selected.towerId) ?? towers[0];
	const floor =
		tower?.floors.find(({ id }) => id === selected.floorId) ?? tower?.floors[0];
	const places = placesOf(floor);
	const ownRow =
		start.own &&
		[
			...structure.commonAreas,
			...towers.flatMap(({ commonAreas }) => commonAreas),
		].some(({ id }) => id === from.id);
	const targetIds = targetIdsOf(mode, tower, floor, [
		...(ownRow && includeOwn ? [from.id] : []),
		...places.filter(({ id }) => chosen.has(id)).map(({ id }) => id),
	]);

	function chooseTower(towerId: string) {
		setSelected({
			towerId,
			floorId: towers.find(({ id }) => id === towerId)?.floors[0]?.id,
		});
		setChosen(new Set());
	}

	function chooseFloor(floorId: string) {
		setSelected({ towerId: tower?.id, floorId });
		setChosen(new Set());
	}

	function choosePlace(placeId: string, next: boolean) {
		setChosen((current) => {
			const copy = new Set(current);
			if (next) copy.add(placeId);
			else copy.delete(placeId);
			return copy;
		});
	}

	return {
		mode,
		setMode,
		towers,
		tower,
		floor,
		places,
		ownRow,
		includeOwn,
		setIncludeOwn,
		chosen,
		choosePlace,
		chooseTower,
		chooseFloor,
		targetIds,
		target: targetOf(mode, tower, floor, targetIds),
	};
}

export type LocationBatchPlace = ReturnType<typeof useLocationBatchPlace>;
