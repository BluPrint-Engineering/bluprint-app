import type { TowerFloor } from "../draft/floorRanges";
import type { TowerDraft } from "../draft/wizardDraftFormat";
import {
	basementAddress,
	entranceHallAddress,
	floorAddress,
	groundAddress,
} from "./planAddresses";
import { floorAreas } from "./planAreas";
import type { PlanContext } from "./planContext";
import {
	basementName,
	floorName,
	GROUND_FLOOR,
	GROUND_HALL,
} from "./planNames";
import type { PlanFloor } from "./planTypes";
import { planUnit } from "./planUnits";

export function groundFloor(
	context: PlanContext,
	tower: TowerDraft,
	towerId: string,
	position: number,
): PlanFloor {
	const groundKey = groundAddress(tower.key);
	const groundId = context.add(
		groundKey,
		towerId,
		"floor",
		GROUND_FLOOR,
		position,
	);
	const hallKey = entranceHallAddress(tower.key);
	context.add(
		hallKey,
		groundId,
		"common_area",
		GROUND_HALL,
		0,
		context.typologies.resolvedId(tower.entranceTypology, "common_area"),
	);
	context.tally.spend.entranceHalls++;
	const areas = floorAreas(tower, { kind: "ground" }, context.draft.floorAreas);
	areas.forEach((area, at) => {
		context.add(
			area.key,
			groundId,
			"common_area",
			area.name,
			1 + at,
			context.typologies.resolvedId(area.typologyKey, "common_area"),
		);
		context.tally.spend.otherAreas++;
	});
	return {
		key: groundKey,
		label: GROUND_FLOOR,
		added: false,
		units: [],
		areas: [
			{
				key: hallKey,
				name: GROUND_HALL,
				kind: "entranceHall",
				typologyKey: tower.entranceTypology,
			},
			...areas,
		],
	};
}

export function basementFloor(
	context: PlanContext,
	tower: TowerDraft,
	towerId: string,
	depth: number,
	position: number,
): PlanFloor {
	const label = basementName(depth, tower.basements);
	const key = basementAddress(tower.key, depth);
	const floorId = context.add(key, towerId, "floor", label, position);
	const areas = floorAreas(
		tower,
		{ kind: "basement", depth },
		context.draft.floorAreas,
	);
	areas.forEach((area, at) => {
		context.add(
			area.key,
			floorId,
			"common_area",
			area.name,
			at,
			context.typologies.resolvedId(area.typologyKey, "common_area"),
		);
		context.tally.spend.otherAreas++;
	});
	return { key, label, added: false, units: [], areas };
}

export interface FloorPlace {
	tower: TowerDraft;
	towerId: string;
	position: number | undefined;
	range: string;
}

export function numberedFloor(
	context: PlanContext,
	{ tower, towerId, position, range }: FloorPlace,
	{ number, stacks }: TowerFloor,
): PlanFloor {
	const floorKey = floorAddress(tower.key, number);
	const floorId = context.add(
		floorKey,
		towerId,
		"floor",
		floorName(number),
		position,
	);
	const place = { tower, floor: number, floorId, range };
	const units = stacks.map((stack, at) => planUnit(context, place, stack, at));

	const areas = floorAreas(
		tower,
		{ kind: "numbered", number },
		context.draft.floorAreas,
	);
	areas.forEach((area, at) => {
		context.add(
			area.key,
			floorId,
			"common_area",
			area.name,
			stacks.length + at,
			context.typologies.resolvedId(area.typologyKey, "common_area"),
		);
		if (area.kind === "floorHall") context.tally.spend.floorHalls++;
		else context.tally.spend.otherAreas++;
	});

	return {
		key: floorKey,
		label: `${number}º`,
		added: context.draft.extend !== undefined,
		units,
		areas,
	};
}
