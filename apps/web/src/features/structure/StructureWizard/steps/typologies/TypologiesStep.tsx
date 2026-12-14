import type { Typology, TypologyLocationType } from "@bluprint/shared";
import { useState } from "react";
import { TypologyNameDialog } from "../../../ConfigurationSections/Typologies/TypologyNameDialog";
import { CopyTypologyDialog } from "../../../typologies/CopyTypologyDialog";
import type { TowerConflict } from "../../draft/assignmentRules";
import {
	catalogOf,
	ofKind,
	takenTypologyNames,
	usedRoomNames,
} from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import {
	typologyLimitReached,
	withNewTypology,
} from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import type { DraftErrors } from "../../draft/wizardDraftValidation";
import { AssignmentRules } from "../rules/AssignmentRules";
import { TYPOLOGY_GROUPS, TypologyGroup } from "./TypologyGroup";
import { useTypologyCopy } from "./useTypologyCopy";

export function TypologiesStep({
	draft,
	errors,
	edit,
	desktop,
	existing,
	roomNames,
	unitsByRule,
	conflicts,
	previewShown,
	onShowPreview,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	desktop: boolean;
	existing: readonly Typology[];
	roomNames: readonly string[];
	unitsByRule: Readonly<Record<string, number>>;
	conflicts: TowerConflict[];
	previewShown: boolean;
	onShowPreview: () => void;
}) {
	const catalog = catalogOf(draft, existing);
	const taken = takenTypologyNames(draft, existing);
	const used = usedRoomNames(roomNames, draft.typologies);
	const atLimit = typologyLimitReached(draft);
	const [naming, setNaming] = useState<{
		locationType: TypologyLocationType;
		returnFocus: () => HTMLElement | null;
	}>();
	const { copying, openCopy, confirmCopy, closeCopy, copyReturnFocus } =
		useTypologyCopy(edit);

	return (
		<div className="grid gap-(--space-5)">
			{TYPOLOGY_GROUPS.map((group) => (
				<TypologyGroup
					key={group.locationType}
					group={group}
					items={ofKind(catalog, group.locationType)}
					draft={draft}
					errors={errors}
					edit={edit}
					used={used}
					atLimit={atLimit}
					desktop={desktop}
					onCopy={openCopy}
					onCreate={(button) =>
						setNaming({
							locationType: group.locationType,
							returnFocus: () => button,
						})
					}
				/>
			))}
			<AssignmentRules
				draft={draft}
				edit={edit}
				desktop={desktop}
				unitTypes={ofKind(catalog, "unit")}
				unitsByRule={unitsByRule}
				conflicts={conflicts}
				previewShown={previewShown}
				onShowPreview={onShowPreview}
			/>
			{naming && (
				<TypologyNameDialog
					draft={{ locationType: naming.locationType, takenNames: taken }}
					onClose={() => setNaming(undefined)}
					onCreate={(name) =>
						edit((current) =>
							withNewTypology(current, name, naming.locationType),
						)
					}
					returnFocus={naming.returnFocus}
				/>
			)}
			{copying && (
				<CopyTypologyDialog
					key={`${copying.key}:${copying.rooms.join("\0")}`}
					name={copying.name}
					rooms={copying.rooms.map((name) => ({ id: name, name }))}
					takenNames={taken}
					onConfirm={(name) => confirmCopy(copying, name)}
					onClose={closeCopy}
					returnFocus={copyReturnFocus}
				/>
			)}
		</div>
	);
}
