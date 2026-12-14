import { sameAreaFloor } from "../draft/areaFloor";
import { coversTower } from "../draft/towerChoice";
import type {
	AreaDraft,
	AreaFloor,
	FloorAreaDraft,
	TowerAreaDraft,
	TowerDraft,
} from "../draft/wizardDraftFormat";
import {
	basementAreaAddress,
	floorAreaAddress,
	floorHallAddress,
	groundAreaAddress,
	projectAreaAddress,
	towerAreaAddress,
} from "./planAddresses";
import type { PlanArea, PlanCommonArea } from "./planTypes";

export const FLOOR_HALL = "Hall";

function areaAddress(tower: string, floor: AreaFloor, key: string): string {
	switch (floor.kind) {
		case "numbered":
			return floorAreaAddress(tower, floor.number, key);
		case "ground":
			return groundAreaAddress(tower, key);
		case "basement":
			return basementAreaAddress(tower, floor.depth, key);
		default: {
			const unreachable: never = floor;
			return unreachable;
		}
	}
}

export function floorAreas(
	tower: TowerDraft,
	floor: AreaFloor,
	drafted: readonly FloorAreaDraft[],
): PlanArea[] {
	const hall: PlanArea[] =
		floor.kind === "numbered" && tower.hall
			? [
					{
						key: floorHallAddress(tower.key, floor.number),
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
				(area) => area.tower === tower.key && sameAreaFloor(area.floor, floor),
			)
			.map(
				(area): PlanArea => ({
					key: areaAddress(tower.key, floor, area.key),
					kind: "floorArea",
					name: area.name.trim(),
					typologyKey: area.typology,
				}),
			),
	];
}

export const towerCommonAreas = (
	tower: string,
	areas: readonly TowerAreaDraft[],
): PlanCommonArea[] =>
	areas
		.filter((area) => coversTower(area.towers, tower))
		.map((area) => ({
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
