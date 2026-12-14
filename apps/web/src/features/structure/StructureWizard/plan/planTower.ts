import { positionsForNewFloors } from "../draft/floorPosition";
import { isBlankRange, towerFloors } from "../draft/floorRanges";
import type { TowerDraft } from "../draft/wizardDraftFormat";
import { SINGLE_TOWER_NAME } from "../draft/wizardDraftStart";
import { towerAddress } from "./planAddresses";
import { towerCommonAreas } from "./planAreas";
import type { PlanContext } from "./planContext";
import { basementFloor, groundFloor, numberedFloor } from "./planFloors";
import { rangeKeysByFloor } from "./planRanges";
import type { PlanCommonArea, PlanFloor, PlanTower } from "./planTypes";

function towerName({ draft, facts, several }: PlanContext, tower: TowerDraft) {
	if (draft.extend) return facts?.name ?? "";
	return several ? tower.name.trim() : SINGLE_TOWER_NAME;
}

function addTowerAreas(
	context: PlanContext,
	tower: TowerDraft,
	towerId: string,
	position: number,
): PlanCommonArea[] {
	const areas = context.several
		? towerCommonAreas(tower.key, context.draft.towerAreas)
		: [];
	areas.forEach((area, at) => {
		context.add(
			area.key,
			towerId,
			"common_area",
			area.name,
			position + at,
			context.typologies.resolvedId(area.typologyKey, "common_area"),
		);
		context.tally.spend.otherAreas++;
	});
	return areas;
}

export function planTower(
	context: PlanContext,
	tower: TowerDraft,
	towerIndex: number,
): PlanTower {
	const { draft, facts, numbering } = context;
	const name = towerName(context, tower);
	const parsed = towerFloors(tower.ranges, numbering);
	if (!parsed) {
		return {
			key: tower.key,
			address: towerAddress(tower.key),
			name,
			floors: [],
			areas: [],
			state: tower.ranges.every(isBlankRange) ? "blank" : "invalid",
			units: 0,
			numberedFloors: 0,
			basements: 0,
		};
	}

	const towerKey = towerAddress(tower.key);
	const towerId =
		draft.extend?.towerId ??
		context.add(towerKey, null, "tower", name, towerIndex);
	const floors: PlanFloor[] = [];
	let position = 0;
	let towerUnits = 0;
	const placed = draft.extend
		? positionsForNewFloors(
				facts?.storedFloors ?? [],
				parsed.map(({ number }) => number),
			)
		: undefined;

	for (let depth = tower.basements; depth >= 1; depth--) {
		floors.push(basementFloor(context, tower, towerId, depth, position++));
	}

	if (tower.ground) {
		floors.push(groundFloor(context, tower, towerId, position++));
	}

	const rangeKeys = rangeKeysByFloor(tower.ranges, numbering);
	for (const floor of parsed) {
		const planned = numberedFloor(
			context,
			{
				tower,
				towerId,
				position: placed ? placed.get(floor.number) : position++,
				range: rangeKeys.get(floor.number) ?? "",
			},
			floor,
		);
		towerUnits += planned.units.length;
		floors.push(planned);
	}
	context.tally.spend.units += towerUnits;

	return {
		key: tower.key,
		address: towerKey,
		name,
		floors,
		areas: addTowerAreas(context, tower, towerId, position),
		state: "valid",
		units: towerUnits,
		numberedFloors: parsed.length,
		basements: tower.basements,
	};
}
