import type { Structure } from "@bluprint/shared";
import type { SaveLocation } from "./saveLabel";

type Named = SaveLocation & { id: string };

function add(
	found: Map<string, Named>,
	id: string,
	name: string,
	unit: boolean,
) {
	found.set(id, { id, name, unit });
}

export function namedLocations(
	structure: Structure,
	ids: readonly string[],
): Named[] {
	const found = new Map<string, Named>();
	for (const area of structure.commonAreas)
		add(found, area.id, area.name, false);
	for (const tower of structure.towers) {
		for (const area of tower.commonAreas) add(found, area.id, area.name, false);
		for (const floor of tower.floors) {
			add(found, floor.id, floor.name, false);
			for (const area of floor.commonAreas)
				add(found, area.id, area.name, false);
			for (const unit of floor.units) add(found, unit.id, unit.name, true);
		}
	}
	return ids.flatMap((id) => {
		const named = found.get(id);
		return named ? [named] : [];
	});
}
