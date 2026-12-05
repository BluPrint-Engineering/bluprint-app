import { type CreateDiscipline, MAX_EXTRA_DISCIPLINES } from "@bluprint/shared";
import { useMemo } from "react";
import {
	type AppliedAdjustment,
	type DraftBatchTower,
	DraftDisciplineBatchDialog,
} from "../disciplines/DraftDisciplineBatchDialog";
import { floorName, GROUND_FLOOR } from "./buildPlan";
import type { DisciplineDefaults } from "./disciplineAdjustments";
import { disciplineLocations } from "./disciplineLocations";
import { towerFloors } from "./floorRanges";
import { floorAddress, groundAddress, towerAddress } from "./planAddresses";
import type { Edit } from "./useWizardDraft";
import { SINGLE_TOWER_NAME, type WizardDraft } from "./wizardDraft";
import { withNewAdjustment, withNewDiscipline } from "./wizardDraftDisciplines";

export function draftTowerName(draft: WizardDraft, index: number): string {
	const typed = draft.towers[index]?.name.trim() ?? "";
	if (draft.towers.length > 1) return typed || `Torre ${index + 1}`;
	return draft.extend ? typed : SINGLE_TOWER_NAME;
}

function draftBatchTowers(draft: WizardDraft): DraftBatchTower[] {
	return draft.towers.flatMap((tower, index) => {
		const floors = towerFloors(tower.ranges, draft.numbering);
		if (!floors) return [];
		return [
			{
				key: towerAddress(tower.key),
				name: draftTowerName(draft, index),
				floors: [
					...(tower.ground
						? [{ id: groundAddress(tower.key), name: GROUND_FLOOR }]
						: []),
					...floors.map(({ number }) => ({
						id: floorAddress(tower.key, number),
						name: floorName(number),
					})),
				],
			},
		];
	});
}

export function DraftBatch({
	draft,
	edit,
	disciplines,
	marked,
	onClose,
	returnFocus,
}: {
	draft: WizardDraft;
	edit: Edit;
	disciplines: readonly DisciplineDefaults[];
	marked?: readonly string[];
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const towers = useMemo(() => draftBatchTowers(draft), [draft]);
	const locations = useMemo(() => disciplineLocations(draft), [draft]);
	const limitReached =
		disciplines.filter(({ type }) => type === "extra").length >=
		MAX_EXTRA_DISCIPLINES;

	function create(discipline: CreateDiscipline) {
		if (limitReached) return { limitReached: true } as const;
		edit((current) => withNewDiscipline(current, discipline));
		return undefined;
	}

	function apply(adjustment: AppliedAdjustment) {
		edit((current) => withNewAdjustment(current, adjustment));
	}

	return (
		<DraftDisciplineBatchDialog
			towers={towers}
			locations={locations}
			adjustments={draft.adjustments}
			disciplines={disciplines}
			limitReached={limitReached}
			marked={marked}
			onCreateDiscipline={create}
			onApply={apply}
			onClose={onClose}
			returnFocus={returnFocus}
		/>
	);
}
