import { AddTag } from "../../../components/Tags";
import {
	choiceFromKeys,
	towerAreaErrors,
	towerAreaFieldId,
} from "../../draft/towerChoice";
import type { catalogOf } from "../../draft/typologyCatalog";
import { typologyLimitReached } from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import { nextAreaKey } from "../../draft/wizardDraftKeys";
import { CommonAreaTypologySelect } from "../CommonAreaTypologySelect";
import { AreaGroup } from "./AreaGroup";
import { TowerAreaRow } from "./TowerAreaRow";

export function TowerAreas({
	draft,
	edit,
	catalog,
	commonTypes,
	typology,
	onTypologyChange,
	onCreateType,
}: {
	draft: WizardDraft;
	edit: (update: (draft: WizardDraft) => WizardDraft) => boolean;
	catalog: ReturnType<typeof catalogOf>;
	commonTypes: { key: string; name: string }[];
	typology: string | null;
	onTypologyChange: (key: string | null) => void;
	onCreateType: (select: HTMLSelectElement) => void;
}) {
	const errors = towerAreaErrors(draft);
	const setTowers = (key: string, keys: string[]) =>
		edit((current) => ({
			...current,
			towerAreas: current.towerAreas.map((area) =>
				area.key === key
					? {
							...area,
							towers: choiceFromKeys(
								keys,
								current.towers.map((tower) => tower.key),
							),
						}
					: area,
			),
		}));
	const remove = (key: string) =>
		edit((current) => ({
			...current,
			towerAreas: current.towerAreas.filter((area) => area.key !== key),
		}));

	return (
		<AreaGroup title="Nas torres" description="Uma em cada torre escolhida.">
			{draft.towerAreas.length > 0 && (
				<ul className="grid rounded-xl bg-card shadow-(--ring-hairline)">
					{draft.towerAreas.map((area) => (
						<TowerAreaRow
							key={area.key}
							area={area}
							draft={draft}
							catalog={catalog}
							error={errors[towerAreaFieldId(area.key)]}
							onTowers={(keys) => setTowers(area.key, keys)}
							onRemove={() => remove(area.key)}
						/>
					))}
				</ul>
			)}
			<CommonAreaTypologySelect
				id="tower-area-typology"
				label="Tipologia da área comum"
				value={typology}
				options={commonTypes}
				createDisabled={typologyLimitReached(draft)}
				onChange={onTypologyChange}
				onCreate={onCreateType}
			/>
			<AddTag
				label="Área comum de cada torre"
				placeholder="Ex.: Salão de festas"
				existing={draft.towerAreas.map((area) => area.name)}
				duplicateMessage="Essa área comum já está na lista."
				onAdd={(name) =>
					edit((current) => ({
						...current,
						towerAreas: [
							...current.towerAreas,
							{ key: nextAreaKey(), name, typology, towers: "all" },
						],
					}))
				}
			/>
		</AreaGroup>
	);
}
