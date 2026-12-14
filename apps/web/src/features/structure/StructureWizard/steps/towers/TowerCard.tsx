import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { plural } from "../../../plural";
import { towerFloors } from "../../draft/floorRanges";
import type { Edit } from "../../draft/useWizardDraft";
import {
	towerLabel,
	withNewRange,
	withTower,
} from "../../draft/wizardDraftEdits";
import type { TowerDraft, WizardDraft } from "../../draft/wizardDraftFormat";
import {
	type DraftErrors,
	towerFieldId,
} from "../../draft/wizardDraftValidation";
import { FOCUS_CARD } from "../useGoToField";
import { BasementsField } from "./BasementsField";
import { RangeCard } from "./RangeCard";
import {
	type CreateCommonType,
	GroundFields,
	HallFields,
} from "./TowerAreaFields";

export const towerCardId = (key: string) => `${key}-card`;

const CARD = cn(
	"grid gap-(--space-4) rounded-lg bg-background p-(--space-4) shadow-(--ring-hairline)",
	FOCUS_CARD,
);

interface TowerCardProps {
	tower: TowerDraft;
	index: number;
	draft: WizardDraft;
	named: boolean;
	errors: DraftErrors;
	edit: Edit;
	commonTypes: { key: string; name: string }[];
	onCreateType: CreateCommonType;
	onCommit: () => void;
	nowLine?: string;
	hallDescription?: string;
}

function TowerNameField({
	index,
	name,
	errors,
	edit,
}: {
	index: number;
	name: string;
	errors: DraftErrors;
	edit: Edit;
}) {
	const nameId = towerFieldId(index, "name");
	const nameError = errors[nameId];
	return (
		<Field data-invalid={nameError !== undefined}>
			<FieldLabel htmlFor={nameId}>Nome</FieldLabel>
			<Input
				id={nameId}
				autoComplete="off"
				maxLength={60}
				aria-invalid={nameError !== undefined}
				aria-describedby={nameError ? `${nameId}-error` : undefined}
				value={name}
				onChange={(event) =>
					edit(
						(current) =>
							withTower(current, index, (other) => ({
								...other,
								name: event.target.value,
							})),
						nameId,
					)
				}
			/>
			{nameError && <FieldError id={`${nameId}-error`}>{nameError}</FieldError>}
		</Field>
	);
}

function TowerRanges({
	title,
	lead,
	footer,
	tower,
	index,
	draft,
	errors,
	edit,
	onCommit,
}: Pick<
	TowerCardProps,
	"tower" | "index" | "draft" | "errors" | "edit" | "onCommit"
> & {
	title: string;
	lead: React.ReactNode;
	footer: string;
}) {
	return (
		<>
			<div className="grid gap-(--space-1)">
				<h3 className="font-medium">{title}</h3>
				<p className="text-sm text-pretty text-muted-foreground">{lead}</p>
			</div>
			<div className="grid gap-(--space-2)">
				{tower.ranges.map((range, at) => (
					<RangeCard
						key={range.key}
						range={range}
						ranges={tower.ranges}
						number={at + 1}
						tower={index}
						numbering={draft.numbering}
						extending={draft.extend !== undefined}
						errors={errors}
						edit={edit}
						onCommit={onCommit}
					/>
				))}
			</div>
			<div className="flex flex-wrap items-center justify-between gap-x-(--space-3)">
				<Button
					type="button"
					variant="ghost"
					className="text-primary"
					onClick={() => edit((current) => withNewRange(current, index))}
				>
					<Plus className="size-5" aria-hidden="true" />
					Faixa
				</Button>
				<span className="text-sm font-semibold">{footer}</span>
			</div>
		</>
	);
}

export function TowerCard({
	named,
	nowLine,
	hallDescription,
	...props
}: TowerCardProps) {
	const { tower, index, draft, errors, edit } = props;
	const floors = towerFloors(tower.ranges, draft.numbering) ?? [];
	const units = floors.reduce((sum, floor) => sum + floor.stacks.length, 0);
	const counted = `${plural(units, "unidade", "unidades")} em ${plural(floors.length, "andar", "andares")}`;

	if (draft.extend !== undefined) {
		return (
			<div id={towerCardId(tower.key)} tabIndex={-1} className={CARD}>
				<TowerRanges
					{...props}
					title="Andares novos"
					lead={nowLine}
					footer={`Nesta adição: ${counted}`}
				/>
				<div className="grid border-t border-border pt-(--space-3)">
					<HallFields {...props} hallDescription={hallDescription} />
				</div>
			</div>
		);
	}

	const label = draft.towers.length > 1 ? towerLabel(draft, index) : "Total";
	return (
		<div id={towerCardId(tower.key)} tabIndex={-1} className={CARD}>
			{named && (
				<TowerNameField
					index={index}
					name={tower.name}
					errors={errors}
					edit={edit}
				/>
			)}
			<TowerRanges
				{...props}
				title="Faixas de andares"
				lead="Cada faixa vai de um andar a outro, com os seus finais. Andar fora de uma faixa não existe."
				footer={`${label}: ${counted}`}
			/>
			<div className="grid gap-(--space-3) border-t border-border pt-(--space-3)">
				<GroundFields {...props} />
				<BasementsField
					count={tower.basements}
					onCountChange={(basements) =>
						edit((current) =>
							withTower(current, index, (other) => ({ ...other, basements })),
						)
					}
				/>
				<HallFields {...props} hallDescription={undefined} />
			</div>
		</div>
	);
}
