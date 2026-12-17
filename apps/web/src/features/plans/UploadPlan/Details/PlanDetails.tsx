import {
	type Discipline,
	PLAN_NAME_MAX_LENGTH,
	type Structure,
} from "@bluprint/shared";
import { Layers } from "lucide-react";
import { useId } from "react";
import { DisciplineDot } from "@/components/DisciplineDot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { LocationPicker } from "../../LocationPicker/LocationPicker";
import type { PlanSaveFailure } from "./saveFailure";

export type PlanSave = {
	label: string;
	disabled: boolean;
	saving: boolean;
	failure: PlanSaveFailure | null;
	onSave: () => void;
	onCancel: () => void;
};

export function SavePlanButton({ save }: { save: PlanSave }) {
	return (
		<Button
			type="button"
			size="lg"
			className="flex-1"
			disabled={save.disabled || save.saving}
			onClick={save.onSave}
		>
			{save.saving
				? "Salvando…"
				: save.failure?.retry
					? "Tentar de novo"
					: save.label}
		</Button>
	);
}

function ReplaceNote({ name }: { name: string }) {
	return (
		<div
			role="status"
			className="flex gap-(--space-3) rounded-lg bg-muted px-(--space-3) py-(--space-3)"
		>
			<Layers className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
			<div className="grid gap-0.5">
				<p className="font-medium">Substitui {name}</p>
				<p className="text-sm text-muted-foreground">
					A atual vira revisão anterior, com os pins dela.
				</p>
			</div>
		</div>
	);
}

function DisciplineRows({
	disciplines,
	value,
	onChange,
	replaced,
}: {
	disciplines: Discipline[];
	value: string;
	onChange: (id: string) => void;
	replaced: string | null;
}) {
	if (disciplines.length === 0) {
		return <Skeleton className="h-24 w-full" />;
	}
	return (
		<fieldset className="grid gap-(--space-2)">
			<legend className="text-sm font-medium">Disciplina</legend>
			<RadioGroup value={value} onValueChange={onChange}>
				{disciplines.map((discipline) => (
					<RadioGroupItem key={discipline.id} value={discipline.id}>
						<span className="flex min-w-0 items-center gap-(--space-3)">
							<DisciplineDot color={discipline.color} />
							<span className="min-w-0 break-words">{discipline.name}</span>
						</span>
					</RadioGroupItem>
				))}
			</RadioGroup>
			{replaced && <ReplaceNote name={replaced} />}
		</fieldset>
	);
}

export function PlanDetails({
	name,
	hint,
	onName,
	disciplines,
	disciplineId,
	onDiscipline,
	replaced,
	structure,
	origin,
	locationIds,
	onLocations,
	locationCount,
	save,
	buttons,
}: {
	name: string;
	hint: string | null;
	onName: (name: string) => void;
	disciplines: Discipline[];
	disciplineId: string;
	onDiscipline: (id: string) => void;
	replaced: string | null;
	structure: Structure | undefined;
	origin: string | undefined;
	locationIds: string[];
	onLocations: (ids: string[]) => void;
	locationCount: number;
	save: PlanSave;
	buttons: boolean;
}) {
	const nameId = useId();
	return (
		<div className="grid gap-(--space-6)">
			<Field>
				<FieldLabel htmlFor={nameId}>Nome da planta</FieldLabel>
				<Input
					id={nameId}
					value={name}
					maxLength={PLAN_NAME_MAX_LENGTH}
					onChange={(event) => onName(event.target.value)}
				/>
				{hint && <FieldDescription>{hint}</FieldDescription>}
			</Field>
			<DisciplineRows
				disciplines={disciplines}
				value={disciplineId}
				onChange={onDiscipline}
				replaced={replaced}
			/>
			<div className="grid gap-(--space-2)">
				<div className="flex items-baseline justify-between gap-(--space-3)">
					<span className="text-sm font-medium">Unidades</span>
					<span className="text-sm text-muted-foreground">{locationCount}</span>
				</div>
				{structure && origin ? (
					<LocationPicker
						structure={structure}
						origin={origin}
						selected={locationIds}
						onChange={(picked) => onLocations(picked.ids)}
					/>
				) : (
					<Skeleton className="h-24 w-full" />
				)}
			</div>
			{save.failure && (
				<Alert variant="destructive">
					<AlertDescription>{save.failure.message}</AlertDescription>
				</Alert>
			)}
			{buttons && (
				<div className="flex gap-(--space-3)">
					<Button
						type="button"
						variant="outline"
						size="lg"
						className="flex-1"
						disabled={save.saving}
						onClick={save.onCancel}
					>
						Cancelar
					</Button>
					<SavePlanButton save={save} />
				</div>
			)}
		</div>
	);
}
