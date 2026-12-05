import { AddTag } from "../../../components/Tags";
import type { catalogOf } from "../../draft/typologyCatalog";
import { typologyLimitReached } from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import { nextAreaKey } from "../../draft/wizardDraftKeys";
import { CommonAreaTypologySelect } from "../CommonAreaTypologySelect";
import { AreaGroup } from "./AreaGroup";
import { AreaTags } from "./AreaTags";

export function TaggedAreas({
	field,
	title,
	description,
	typologyId,
	addLabel,
	placeholder,
	draft,
	edit,
	catalog,
	commonTypes,
	typology,
	onTypologyChange,
	onCreateType,
}: {
	field: "projectAreas" | "towerAreas";
	title: string;
	description: string;
	typologyId: string;
	addLabel: string;
	placeholder: string;
	draft: WizardDraft;
	edit: (update: (draft: WizardDraft) => WizardDraft) => boolean;
	catalog: ReturnType<typeof catalogOf>;
	commonTypes: { key: string; name: string }[];
	typology: string | null;
	onTypologyChange: (key: string | null) => void;
	onCreateType: (select: HTMLSelectElement) => void;
}) {
	return (
		<AreaGroup title={title} description={description}>
			<AreaTags
				areas={draft[field]}
				catalog={catalog}
				onRemove={(index) =>
					edit((current) => ({
						...current,
						[field]: current[field].filter((_, at) => at !== index),
					}))
				}
			/>
			<CommonAreaTypologySelect
				id={typologyId}
				label="Tipologia da área comum"
				value={typology}
				options={commonTypes}
				createDisabled={typologyLimitReached(draft)}
				onChange={onTypologyChange}
				onCreate={onCreateType}
			/>
			<AddTag
				label={addLabel}
				placeholder={placeholder}
				existing={draft[field].map((area) => area.name)}
				duplicateMessage="Essa área comum já está na lista."
				onAdd={(name) =>
					edit((current) => ({
						...current,
						[field]: [
							...current[field],
							{ key: nextAreaKey(), name, typology },
						],
					}))
				}
			/>
		</AreaGroup>
	);
}
