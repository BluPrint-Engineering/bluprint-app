import {
	floorAreaAddress,
	floorHallAddress,
	projectAreaAddress,
	towerAreaAddress,
} from "./planAddresses";
import type { PlanArea, PlanCommonArea } from "./planTypes";
import type {
	AreaDraft,
	FloorAreaDraft,
	TowerDraft,
} from "./wizardDraftFormat";
import { FLOOR_HALL } from "./wizardDraftStart";

export function floorAreas(
	tower: TowerDraft,
	towerIndex: number,
	floor: number,
	drafted: readonly FloorAreaDraft[],
): PlanArea[] {
	const hall: PlanArea[] = tower.hall
		? [
				{
					key: floorHallAddress(tower.key, floor),
					kind: "floorHall",
					name: FLOOR_HALL,
					typologyKey: tower.hallTypology,
				},
			]
		: [];
	return [
		...hall,
		...drafted
			.filter(
				(area) => area.tower === towerIndex && Number(area.floor) === floor,
			)
			.map(
				(area): PlanArea => ({
					key: floorAreaAddress(tower.key, floor, area.key),
					kind: "floorArea",
					name: area.name.trim(),
					typologyKey: area.typology,
				}),
			),
	];
}

export const towerCommonAreas = (
	tower: string,
	areas: readonly AreaDraft[],
): PlanCommonArea[] =>
	areas.map((area) => ({
		key: towerAreaAddress(tower, area.key),
		name: area.name.trim(),
		typologyKey: area.typology,
	}));

export const projectCommonAreas = (
	areas: readonly AreaDraft[],
): PlanCommonArea[] =>
	areas.map((area) => ({
		key: projectAreaAddress(area.key),
		name: area.name.trim(),
		typologyKey: area.typology,
	}));
