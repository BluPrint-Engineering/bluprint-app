import { towerFloorChoices } from "../../draft/areaFloor";
import type { AreaFloor, WizardDraft } from "../../draft/wizardDraftFormat";

export type FloorAreaInput = {
	name: string;
	tower: string;
	floor: AreaFloor | null;
	typology: string | null;
};

export function newFloorArea(draft: WizardDraft): FloorAreaInput {
	const tower = draft.towers[0];
	return {
		name: "",
		tower: tower?.key ?? "",
		floor: tower
			? (towerFloorChoices(tower, draft.numbering)[0]?.floor ?? null)
			: null,
		typology: null,
	};
}
