import {
	basementAddress,
	entranceHallAddress,
	floorAddress,
	groundAddress,
	towerAddress,
	unitAddress,
} from "../plan/planAddresses";
import {
	floorAreas,
	projectCommonAreas,
	towerCommonAreas,
} from "../plan/planAreas";
import type { DisciplineLocation } from "./disciplineAdjustments";
import { type Numbering, towerFloors } from "./floorRanges";
import type { WizardDraft } from "./wizardDraftFormat";

export function disciplineLocations(
	draft: WizardDraft,
	numbering: Numbering = draft.numbering,
): DisciplineLocation[] {
	const several = draft.towers.length > 1;
	const locations: DisciplineLocation[] = [];

	draft.towers.forEach((tower) => {
		const floors = towerFloors(tower.ranges, numbering);
		if (!floors) return;
		const towerAt = towerAddress(tower.key);

		for (let depth = tower.basements; depth >= 1; depth--) {
			for (const area of floorAreas(
				tower,
				{ kind: "basement", depth },
				draft.floorAreas,
			)) {
				locations.push({
					address: area.key,
					type: "common_area",
					tower: towerAt,
					floor: basementAddress(tower.key, depth),
				});
			}
		}

		if (tower.ground) {
			locations.push({
				address: entranceHallAddress(tower.key),
				type: "common_area",
				tower: towerAt,
				floor: groundAddress(tower.key),
			});
			for (const area of floorAreas(
				tower,
				{ kind: "ground" },
				draft.floorAreas,
			)) {
				locations.push({
					address: area.key,
					type: "common_area",
					tower: towerAt,
					floor: groundAddress(tower.key),
				});
			}
		}

		for (const { number, stacks } of floors) {
			const floorAt = floorAddress(tower.key, number);
			for (const { position } of stacks) {
				locations.push({
					address: unitAddress(tower.key, number, position),
					type: "unit",
					tower: towerAt,
					floor: floorAt,
				});
			}
			const areas = floorAreas(
				tower,
				{ kind: "numbered", number },
				draft.floorAreas,
			).map(({ key }) => key);
			for (const address of areas) {
				locations.push({
					address,
					type: "common_area",
					tower: towerAt,
					floor: floorAt,
				});
			}
		}

		if (several) {
			for (const area of towerCommonAreas(tower.key, draft.towerAreas)) {
				locations.push({
					address: area.key,
					type: "common_area",
					tower: towerAt,
					floor: null,
				});
			}
		}
	});

	for (const area of projectCommonAreas(draft.projectAreas)) {
		locations.push({
			address: area.key,
			type: "common_area",
			tower: null,
			floor: null,
		});
	}
	return locations;
}
