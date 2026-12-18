import { PLAN_NAME_MAX_LENGTH, type Plan } from "@bluprint/shared";
import { useId, useState } from "react";
import { toast } from "sonner";
import { FormDialog } from "@/components/FormDialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useClearSessionDraft } from "@/features/auth";
import { planWriteError, useRenamePlanMutation } from "../../api/planWrites";
import { PLAN_DELIVERED, PLAN_GONE, RENAME_FAILED } from "./planMenuText";

const EMPTY_NAME = "Escreva o nome da planta.";
const LONG_NAME = `O nome vai até ${PLAN_NAME_MAX_LENGTH} caracteres.`;

function nameError(name: string) {
	const trimmed = name.trim();
	if (trimmed === "") return EMPTY_NAME;
	return trimmed.length > PLAN_NAME_MAX_LENGTH ? LONG_NAME : undefined;
}

export function RenamePlanDialog({
	projectId,
	plan,
	restoredName,
	onClose,
	returnFocus,
}: {
	projectId: string;
	plan: Pick<Plan, "id" | "name">;
	restoredName: string | undefined;
	onClose: () => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const fieldId = useId();
	const rename = useRenamePlanMutation(projectId);
	const clearDraft = useClearSessionDraft("rename-plan");
	const [name, setName] = useState(restoredName ?? plan.name);
	const [error, setError] = useState<string>();

	function close() {
		clearDraft();
		onClose();
	}

	function submit() {
		const invalid = nameError(name);
		if (invalid) return setError(invalid);
		const trimmed = name.trim();
		if (trimmed === plan.name) return close();
		rename.mutate(
			{ planId: plan.id, name: trimmed },
			{
				onSuccess: close,
				onError: (failure) => {
					const kind = planWriteError(failure);
					if (kind === "gone") toast(PLAN_GONE);
					if (kind === "delivered") toast(PLAN_DELIVERED);
					if (kind === "gone" || kind === "delivered") close();
				},
			},
		);
	}

	const failed =
		rename.isError &&
		!["gone", "delivered"].includes(planWriteError(rename.error));

	return (
		<FormDialog
			title="Renomear a planta"
			submitLabel="Salvar"
			pendingLabel="Salvando…"
			pending={rename.isPending}
			formId={fieldId}
			onSubmit={submit}
			onClose={close}
			returnFocus={returnFocus}
		>
			{failed && (
				<Alert variant="destructive">
					<AlertDescription>{RENAME_FAILED}</AlertDescription>
				</Alert>
			)}
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${fieldId}-name`}>Nome</FieldLabel>
				<Input
					id={`${fieldId}-name`}
					autoComplete="off"
					enterKeyHint="done"
					maxLength={PLAN_NAME_MAX_LENGTH + 20}
					value={name}
					disabled={rename.isPending}
					aria-invalid={!!error}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => {
						setError(undefined);
						setName(event.target.value);
					}}
				/>
				{error && <FieldError>{error}</FieldError>}
			</Field>
		</FormDialog>
	);
}
