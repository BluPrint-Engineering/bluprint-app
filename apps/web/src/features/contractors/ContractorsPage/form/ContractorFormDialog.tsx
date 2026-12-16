import {
	CONTRACTOR_NAME_MAX_LENGTH,
	type Contractor,
	type Discipline,
} from "@bluprint/shared";
import { useId } from "react";
import { CheckRow } from "@/components/CheckRow";
import { FormDialog } from "@/components/FormDialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
	EDIT_CONTRACTOR,
	NEW_CONTRACTOR,
	SAVE_FAILED,
} from "../contractorsText";
import type { FormTarget } from "./contractorTarget";
import { useContractorForm } from "./useContractorForm";

export function ContractorFormDialog({
	projectId,
	target,
	contractors,
	disciplines,
	onClose,
	returnFocus,
}: {
	projectId: string;
	target: FormTarget;
	contractors: readonly Contractor[];
	disciplines: readonly Discipline[];
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const formId = useId();
	const disciplinesId = useId();
	const form = useContractorForm({
		projectId,
		target,
		contractors,
		onClose,
	});
	const choices = disciplines.filter(({ type }) => type !== "general");

	return (
		<FormDialog
			title={target.mode === "create" ? NEW_CONTRACTOR : EDIT_CONTRACTOR}
			submitLabel="Salvar"
			pendingLabel="Salvando…"
			pending={form.pending}
			formId={formId}
			onSubmit={form.submit}
			onClose={form.close}
			returnFocus={returnFocus}
		>
			{form.failed && (
				<Alert variant="destructive">
					<AlertDescription>{SAVE_FAILED}</AlertDescription>
				</Alert>
			)}
			<Field data-invalid={!!form.error}>
				<FieldLabel htmlFor={`${formId}-name`}>Nome</FieldLabel>
				<Input
					id={`${formId}-name`}
					autoComplete="off"
					enterKeyHint="done"
					maxLength={CONTRACTOR_NAME_MAX_LENGTH + 20}
					value={form.name}
					disabled={form.pending}
					aria-invalid={!!form.error}
					aria-describedby={form.error ? `${formId}-name-error` : undefined}
					onChange={(event) => form.rename(event.target.value)}
				/>
				{form.error && (
					<FieldError id={`${formId}-name-error`}>{form.error}</FieldError>
				)}
			</Field>
			{choices.length > 0 && (
				<div className="grid gap-(--space-2)">
					<span id={disciplinesId} className="text-sm font-medium">
						Disciplinas
					</span>
					<ul
						aria-labelledby={disciplinesId}
						className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
					>
						{choices.map((discipline) => (
							<CheckRow
								key={discipline.id}
								checked={form.disciplineIds.includes(discipline.id)}
								disabled={form.pending}
								onCheckedChange={(on) => form.toggle(discipline.id, on)}
							>
								{discipline.name}
							</CheckRow>
						))}
					</ul>
				</div>
			)}
		</FormDialog>
	);
}
