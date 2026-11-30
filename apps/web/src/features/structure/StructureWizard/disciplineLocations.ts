import type { DisciplineLocation } from "./disciplineAdjustments";
import { type Numbering, towerFloors } from "./floorRanges";
import {
	entranceHallAddress,
	floorAddress,
	floorAreaAddress,
	floorHallAddress,
	groundAddress,
	projectAreaAddress,
	towerAddress,
	towerAreaAddress,
	unitAddress,
} from "./planAddresses";
import type { WizardDraft } from "./wizardDraftFormat";

export function disciplineLocations(
	draft: WizardDraft,
	numbering: Numbering = draft.numbering,
): DisciplineLocation[] {
	const several = draft.towers.length > 1;
	const locations: DisciplineLocation[] = [];

	draft.towers.forEach((tower, towerIndex) => {
		const floors = towerFloors(tower.ranges, numbering);
		if (!floors) return;
		const towerAt = towerAddress(tower.key);

		if (tower.ground) {
			locations.push({
				address: entranceHallAddress(tower.key),
				type: "common_area",
				tower: towerAt,
				floor: groundAddress(tower.key),
			});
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
			const areas = [
				...(tower.hall ? [floorHallAddress(tower.key, number)] : []),
				...draft.floorAreas
					.filter(
						(area) =>
							area.tower === towerIndex && Number(area.floor) === number,
					)
					.map((area) => floorAreaAddress(tower.key, number, area.key)),
			];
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
			for (const area of draft.towerAreas) {
				locations.push({
					address: towerAreaAddress(tower.key, area.key),
					type: "common_area",
					tower: towerAt,
					floor: null,
				});
			}
		}
	});

	for (const area of draft.projectAreas) {
		locations.push({
			address: projectAreaAddress(area.key),
			type: "common_area",
			tower: null,
			floor: null,
		});
	}
	return locations;
}
