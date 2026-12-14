import type { Typology } from "@bluprint/shared";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { uuidV7 } from "@/lib/uuidV7";
import { TypologyNameDialog } from "../../../ConfigurationSections/Typologies/TypologyNameDialog";
import {
	catalogOf,
	ofKind,
	takenTypologyNames,
} from "../../draft/typologyCatalog";
import { withNewTypology } from "../../draft/wizardDraftEdits";
import type { WizardDraft } from "../../draft/wizardDraftFormat";
import type { DraftErrors } from "../../draft/wizardDraftValidation";
import { FOCUS_BLOCK } from "../useGoToField";
import { AreaGroup } from "./AreaGroup";
import { FloorAreaForm } from "./FloorAreaForm";
import { FloorAreaList } from "./FloorAreaList";
import { EMPTY_FLOOR_AREA, type FloorAreaInput } from "./floorAreaInput";
import { TaggedAreas } from "./TaggedAreas";

type Edit = (update: (draft: WizardDraft) => WizardDraft) => boolean;

export const COMMON_AREAS_ID = "wizard-common-areas";

function FloorAreas({
	draft,
	errors,
	edit,
	catalog,
	commonTypes,
	floorArea,
	onFloorAreaChange,
	openCreate,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	catalog: ReturnType<typeof catalogOf>;
	commonTypes: { key: string; name: string }[];
	floorArea: FloorAreaInput | undefined;
	onFloorAreaChange: (value: FloorAreaInput | undefined) => void;
	openCreate: (select: HTMLSelectElement, apply: (key: string) => void) => void;
}) {
	return (
		<AreaGroup
			title="Num andar só"
			description="Para o que só existe ali, como o terraço da cobertura."
		>
			<FloorAreaList
				draft={draft}
				errors={errors}
				catalog={catalog}
				onRemove={(key) =>
					edit((current) => ({
						...current,
						floorAreas: current.floorAreas.filter((other) => other.key !== key),
					}))
				}
			/>
			{floorArea ? (
				<FloorAreaForm
					draft={draft}
					value={floorArea}
					commonTypes={commonTypes}
					onChange={onFloorAreaChange}
					onCancel={() => onFloorAreaChange(undefined)}
					onCreateType={(select) =>
						openCreate(select, (key) =>
							onFloorAreaChange({ ...floorArea, typology: key }),
						)
					}
					onAdd={(area) => {
						const added = edit((current) => ({
							...current,
							floorAreas: [...current.floorAreas, { key: uuidV7(), ...area }],
						}));
						if (added) onFloorAreaChange(undefined);
					}}
				/>
			) : (
				<Button
					type="button"
					variant="ghost"
					className="justify-self-start text-primary"
					onClick={() => onFloorAreaChange(EMPTY_FLOOR_AREA)}
				>
					<Plus className="size-5" aria-hidden="true" />
					Área comum num andar
				</Button>
			)}
		</AreaGroup>
	);
}

export function CommonAreasStep({
	draft,
	errors,
	edit,
	floorArea,
	onFloorAreaChange,
	existing,
}: {
	draft: WizardDraft;
	errors: DraftErrors;
	edit: Edit;
	floorArea: FloorAreaInput | undefined;
	onFloorAreaChange: (value: FloorAreaInput | undefined) => void;
	existing: readonly Typology[];
}) {
	const catalog = catalogOf(draft, existing);
	const commonTypes = ofKind(catalog, "common_area");
	const [projectType, setProjectType] = useState<string | null>(null);
	const [towerType, setTowerType] = useState<string | null>(null);
	const [naming, setNaming] = useState<{
		returnFocus: () => HTMLElement | null;
		apply: (key: string) => void;
	}>();
	const chosen = (picked: string | null) =>
		commonTypes.some((option) => option.key === picked) ? picked : null;
	const openCreate = (
		select: HTMLSelectElement,
		apply: (key: string) => void,
	) => setNaming({ returnFocus: () => select, apply });
	const shared = { draft, edit, catalog, commonTypes };

	return (
		<div
			id={COMMON_AREAS_ID}
			tabIndex={-1}
			className={cn("grid gap-(--space-5)", FOCUS_BLOCK)}
		>
			{!draft.extend && (
				<TaggedAreas
					{...shared}
					field="projectAreas"
					title="Da obra"
					description="Fora das torres: garagem, fachada, piscina."
					typologyId="project-area-typology"
					addLabel="Área comum da obra"
					placeholder="Ex.: Guarita"
					typology={chosen(projectType)}
					onTypologyChange={setProjectType}
					onCreateType={(select) => openCreate(select, setProjectType)}
				/>
			)}
			{draft.towers.length > 1 && (
				<TaggedAreas
					{...shared}
					field="towerAreas"
					title="Em cada torre"
					description="Criada uma vez em cada torre."
					typologyId="tower-area-typology"
					addLabel="Área comum de cada torre"
					placeholder="Ex.: Salão de festas"
					typology={chosen(towerType)}
					onTypologyChange={setTowerType}
					onCreateType={(select) => openCreate(select, setTowerType)}
				/>
			)}
			<FloorAreas
				{...shared}
				errors={errors}
				floorArea={floorArea}
				onFloorAreaChange={onFloorAreaChange}
				openCreate={openCreate}
			/>
			{naming && (
				<TypologyNameDialog
					draft={{
						locationType: "common_area",
						takenNames: takenTypologyNames(draft, existing),
					}}
					onClose={() => setNaming(undefined)}
					onCreate={(name) => {
						let created = "";
						edit((current) => {
							const next = withNewTypology(current, name, "common_area");
							created = next.typologies.at(-1)?.key ?? "";
							return next;
						});
						if (created) naming.apply(created);
					}}
					returnFocus={naming.returnFocus}
				/>
			)}
		</div>
	);
}
