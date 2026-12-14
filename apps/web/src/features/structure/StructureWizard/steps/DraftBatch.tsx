import { type CreateDiscipline, MAX_EXTRA_DISCIPLINES } from "@bluprint/shared";
import { useMemo } from "react";
import {
	type AppliedAdjustment,
	type DraftBatchTower,
	DraftDisciplineBatchDialog,
} from "../../disciplines/batch/DraftDisciplineBatchDialog";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import { disciplineLocations } from "../draft/disciplineLocations";
import { towerFloors } from "../draft/floorRanges";
import type { Edit } from "../draft/useWizardDraft";
import {
	withNewAdjustment,
	withNewDiscipline,
} from "../draft/wizardDraftDisciplines";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { SINGLE_TOWER_NAME } from "../draft/wizardDraftStart";
import {
	basementAddress,
	floorAddress,
	groundAddress,
	towerAddress,
} from "../plan/planAddresses";
import { basementName, floorName, GROUND_FLOOR } from "../plan/planNames";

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
					...Array.from({ length: tower.basements }, (_, at) => {
						const depth = tower.basements - at;
						return {
							id: basementAddress(tower.key, depth),
							name: basementName(depth, tower.basements),
						};
					}),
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
