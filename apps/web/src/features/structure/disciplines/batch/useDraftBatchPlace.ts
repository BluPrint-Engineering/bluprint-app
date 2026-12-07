import { useState } from "react";
import {
	type DisciplineLocation,
	type DisciplineTarget,
	resolveTarget,
} from "../../StructureWizard/draft/disciplineAdjustments";

export type DraftBatchMode = "marked" | "floor" | "tower";

export function useDraftBatchPlace(
	towers: readonly {
		key: string;
		name: string;
		floors: readonly { id: string; name: string }[];
	}[],
	locations: readonly DisciplineLocation[],
	marked: readonly string[],
) {
	const [mode, setMode] = useState<DraftBatchMode>(
		marked.length > 0 ? "marked" : "floor",
	);
	const [selected, setSelected] = useState<{
		towerKey?: string | undefined;
		floorId?: string | undefined;
	}>({});

	const choices = towers.map(({ key, name, floors }) => ({
		id: key,
		name,
		floors,
	}));
	const tower =
		choices.find(({ id }) => id === selected.towerKey) ?? choices[0];
	const floor =
		tower?.floors.find(({ id }) => id === selected.floorId) ?? tower?.floors[0];

	const reached = (():
		| {
				target: DisciplineTarget | { kind: "marked" };
				addresses: string[];
		  }
		| undefined => {
		if (mode === "marked") {
			return { target: { kind: "marked" }, addresses: [...marked] };
		}
		if (mode === "floor") {
			if (!floor) return undefined;
			const target = { kind: "floor", floor: floor.id } as const;
			return { target, addresses: resolveTarget(locations, target) };
		}
		if (!tower) return undefined;
		const target = { kind: "tower", tower: tower.id } as const;
		return { target, addresses: resolveTarget(locations, target) };
	})();

	function chooseTower(towerKey: string) {
		setSelected({
			towerKey,
			floorId: choices.find(({ id }) => id === towerKey)?.floors[0]?.id,
		});
	}

	function chooseFloor(floorId: string) {
		setSelected({ towerKey: tower?.id, floorId });
	}

	return {
		mode,
		setMode,
		choices,
		tower,
		floor,
		chooseTower,
		chooseFloor,
		reached,
	};
}

export type DraftBatchPlace = ReturnType<typeof useDraftBatchPlace>;
