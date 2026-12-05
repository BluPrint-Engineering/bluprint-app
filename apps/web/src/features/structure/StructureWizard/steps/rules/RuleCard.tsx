import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { plural } from "../../../plural";
import { ruleOptions } from "../../draft/assignmentRules";
import type { CatalogTypology } from "../../draft/typologyCatalog";
import type { Edit } from "../../draft/useWizardDraft";
import type { RuleDraft, WizardDraft } from "../../draft/wizardDraftFormat";
import { towerShapes } from "../../draft/wizardDraftRules";
import {
	type RuleField,
	ruleErrors,
	ruleFieldId,
} from "../../draft/wizardDraftValidation";
import { SELECT } from "../fieldStyles";
import { FOCUS_CARD } from "../useGoToField";
import { FinalsMenu } from "./FinalsMenu";
import { FloorSelect } from "./FloorSelect";
import { RuleTowersMenu } from "./RuleTowersMenu";

export const ruleCardId = (key: string) => `${key}-card`;

interface RuleCardProps {
	rule: RuleDraft;
	number: number;
	draft: WizardDraft;
	unitTypes: readonly CatalogTypology[];
	units: number;
	conflicts: readonly string[];
	edit: Edit;
}

function RuleHeader({
	rule,
	number,
	unitTypes,
	units,
	edit,
}: Omit<RuleCardProps, "draft" | "conflicts">) {
	const typology = unitTypes.find((item) => item.key === rule.typology);
	return (
		<div className="grid grid-cols-[minmax(0,1fr)_44px] items-start gap-(--space-2)">
			<div className="grid gap-(--space-1)">
				<span className="font-semibold [overflow-wrap:anywhere]">
					{typology ? `Regra ${number} · ${typology.name}` : `Regra ${number}`}
				</span>
				<span className="text-sm text-muted-foreground">
					{plural(units, "unidade", "unidades")}
				</span>
			</div>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				aria-label={`Tirar a regra ${number}`}
				onClick={() =>
					edit((current) => ({
						...current,
						rules: current.rules.filter((other) => other.key !== rule.key),
					}))
				}
			>
				<X className="size-5" aria-hidden="true" />
			</Button>
		</div>
	);
}

function RuleFloors({
	rule,
	number,
	floors,
	set,
}: {
	rule: RuleDraft;
	number: number;
	floors: number[];
	set: (patch: Partial<RuleDraft>) => void;
}) {
	return (
		<div className="grid grid-cols-2 items-start gap-(--space-2)">
			<FloorSelect
				rule={rule}
				number={number}
				field="fromFloor"
				label="Do andar"
				unbounded="Primeiro"
				floors={floors}
				onChange={(fromFloor) =>
					set({
						fromFloor,
						...(fromFloor !== null &&
							rule.toFloor !== null &&
							rule.toFloor < fromFloor && { toFloor: null }),
					})
				}
			/>
			<FloorSelect
				rule={rule}
				number={number}
				field="toFloor"
				label="Até o andar"
				unbounded="Último"
				floors={floors.filter(
					(floor) => rule.fromFloor === null || floor >= rule.fromFloor,
				)}
				onChange={(toFloor) => set({ toFloor })}
			/>
		</div>
	);
}

function RuleMessages({
	rule,
	errors,
	conflicts,
}: {
	rule: RuleDraft;
	errors: ReturnType<typeof ruleErrors>;
	conflicts: readonly string[];
}) {
	const messages = (["towers", "finals"] as const).flatMap(
		(field: RuleField) => {
			const message = errors[ruleFieldId(rule.key, field)];
			return message ? [{ field, message }] : [];
		},
	);
	return (
		<>
			{conflicts.length > 0 && (
				<div
					id={`${rule.key}-conflicts`}
					className="grid gap-(--space-1) text-sm text-destructive"
				>
					{conflicts.map((line) => (
						<p key={line}>{line}</p>
					))}
				</div>
			)}
			{messages.map(({ field, message }) => (
				<FieldError key={field} id={`${ruleFieldId(rule.key, field)}-error`}>
					{message}
				</FieldError>
			))}
		</>
	);
}

export function RuleCard(props: RuleCardProps) {
	const { rule, number, draft, unitTypes, conflicts, edit } = props;
	const errors = ruleErrors([rule]);
	const options = ruleOptions(rule.towers, towerShapes(draft));
	const set = (patch: Partial<RuleDraft>) =>
		edit((current) => ({
			...current,
			rules: current.rules.map((other) =>
				other.key === rule.key ? { ...other, ...patch } : other,
			),
		}));
	const errorId = (field: RuleField) =>
		errors[ruleFieldId(rule.key, field)] === undefined
			? undefined
			: `${ruleFieldId(rule.key, field)}-error`;
	const showTower = draft.towers.length > 1 || rule.towers.length === 0;
	const finalsInvalid = errorId("finals") !== undefined || conflicts.length > 0;

	return (
		<fieldset
			id={ruleCardId(rule.key)}
			tabIndex={-1}
			aria-label={`Regra ${number}`}
			className={cn(
				"grid min-w-0 gap-(--space-3) rounded-lg bg-background p-(--space-4) shadow-(--ring-hairline)",
				FOCUS_CARD,
				conflicts.length > 0 && "ring-1 ring-destructive",
			)}
		>
			<RuleHeader {...props} />
			<Field>
				<FieldLabel htmlFor={`${rule.key}-type`}>Tipologia</FieldLabel>
				<select
					id={`${rule.key}-type`}
					aria-label={`Tipologia da regra ${number}`}
					className={SELECT}
					value={rule.typology}
					onChange={(event) => set({ typology: event.target.value })}
				>
					{unitTypes.map((item) => (
						<option key={item.key} value={item.key}>
							{item.name}
						</option>
					))}
				</select>
			</Field>
			{showTower && (
				<Field data-invalid={errorId("towers") !== undefined}>
					<FieldLabel htmlFor={ruleFieldId(rule.key, "towers")}>
						Torres
					</FieldLabel>
					<RuleTowersMenu
						ruleKey={rule.key}
						number={number}
						towers={draft.towers}
						chosen={rule.towers}
						invalid={errorId("towers") !== undefined}
						describedBy={errorId("towers")}
						onChange={(towers) => set({ towers })}
					/>
				</Field>
			)}
			<Field data-invalid={finalsInvalid}>
				<FieldLabel htmlFor={ruleFieldId(rule.key, "finals")}>
					Finais
				</FieldLabel>
				<FinalsMenu
					rule={rule}
					number={number}
					finals={options.finals}
					numbering={draft.numbering}
					invalid={finalsInvalid}
					describedBy={
						[
							errorId("finals"),
							conflicts.length > 0 ? `${rule.key}-conflicts` : undefined,
						]
							.filter(Boolean)
							.join(" ") || undefined
					}
					onChange={(finals) => set({ finals })}
				/>
			</Field>
			<RuleFloors
				rule={rule}
				number={number}
				floors={options.floors}
				set={set}
			/>
			<RuleMessages rule={rule} errors={errors} conflicts={conflicts} />
		</fieldset>
	);
}
