import type { Typology } from "@bluprint/shared";
import { useState } from "react";
import { TypologyNameDialog } from "../../../ConfigurationSections/Typologies/TypologyNameDialog";
import {
	catalogOf,
	ofKind,
	takenTypologyNames,
} from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import { withNewTypology, withTowerCount } from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import type { DraftErrors } from "../../draft/wizardDraftValidation";
import { NumberingField } from "./NumberingField";
import type { CreateCommonType } from "./TowerAreaFields";
import { TowerCard } from "./TowerCard";
import { TowerCountField } from "./TowerCountField";

export function TowersStep({
	draft,
	errors,
	edit,
	desktop,
	existing,
	onCommit,
	nowLine,
	hallDescription,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	onCommit: () => void;
	desktop: boolean;
	existing: readonly Typology[];
	nowLine?: string;
	hallDescription?: string;
}) {
	const [naming, setNaming] = useState<{
		returnFocus: () => HTMLElement | null;
		apply: (draft: WizardDraft, key: string) => WizardDraft;
	}>();
	const commonTypes = ofKind(catalogOf(draft, existing), "common_area");
	const count = draft.towers.length;
	const createType: CreateCommonType = (select, apply) =>
		setNaming({ returnFocus: () => select, apply });
	const card = { draft, errors, edit, commonTypes, onCommit };
	const nameDialog = naming && (
		<TypologyNameDialog
			draft={{
				locationType: "common_area",
				takenNames: takenTypologyNames(draft, existing),
			}}
			onClose={() => setNaming(undefined)}
			onCreate={(name) =>
				edit((current) => {
					const next = withNewTypology(current, name, "common_area");
					const key = next.typologies.at(-1)?.key;
					return key ? naming.apply(next, key) : next;
				})
			}
			returnFocus={naming.returnFocus}
		/>
	);

	if (draft.extend) {
		const [tower] = draft.towers;
		return (
			<>
				{tower && (
					<TowerCard
						{...card}
						tower={tower}
						index={0}
						named={false}
						onCreateType={createType}
						{...(nowLine !== undefined && { nowLine })}
						{...(hallDescription !== undefined && { hallDescription })}
					/>
				)}
				{nameDialog}
			</>
		);
	}

	return (
		<>
			<div className="grid gap-(--space-4)">
				<TowerCountField
					count={count}
					onCountChange={(next) =>
						edit((current) => withTowerCount(current, next))
					}
				/>
				{draft.towers.map((tower, index) => (
					<TowerCard
						{...card}
						key={tower.key}
						tower={tower}
						index={index}
						named={count > 1}
						onCreateType={createType}
					/>
				))}
				<NumberingField draft={draft} edit={edit} desktop={desktop} />
			</div>
			{nameDialog}
		</>
	);
}
