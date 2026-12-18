import type { Typology } from "@bluprint/shared";
import { CircleAlert } from "lucide-react";
import { useId } from "react";
import { FormDialog } from "@/components/FormDialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { NameField } from "./NameField";
import { CREATE_TEXT, type NameDialogTarget } from "./typologyNameTarget";
import { CHANGED_TEXT, changedTitleText } from "./typologySaveText";
import { useTypologyNameForm } from "./useTypologyNameForm";

export function ServerTypologyNameDialog({
	projectId,
	target,
	typologies,
	onClose,
	onCreated,
	returnFocus,
}: {
	projectId: string;
	target: NameDialogTarget;
	typologies: Typology[];
	onClose: () => void;
	onCreated: (typology: Typology) => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const fieldId = useId();
	const form = useTypologyNameForm({
		projectId,
		target,
		typologies,
		onClose,
		onCreated,
	});
	const creating = target.mode === "create" && CREATE_TEXT[target.locationType];

	return (
		<FormDialog
			title={creating ? creating.title : "Renomear a tipologia"}
			{...(!creating && {
				description: "O nome novo vale em todos os locais da tipologia.",
			})}
			submitLabel={creating ? "Criar" : "Salvar"}
			pendingLabel={creating ? "Criando…" : "Salvando…"}
			pending={form.pending}
			formId={fieldId}
			onSubmit={form.submit}
			onClose={form.close}
			returnFocus={returnFocus}
		>
			{form.failed && (
				<Alert variant="destructive">
					<AlertDescription>
						{
							"Não foi possível salvar a tipologia.\nConfira sua conexão e tente de novo."
						}
					</AlertDescription>
				</Alert>
			)}
			{form.changed && !form.pending && form.live && (
				<Alert variant="destructive">
					<CircleAlert aria-hidden="true" />
					<AlertTitle>{changedTitleText(form.live)}</AlertTitle>
					<AlertDescription>{CHANGED_TEXT}</AlertDescription>
				</Alert>
			)}
			<NameField
				id={fieldId}
				value={form.name}
				error={form.error}
				example={creating ? creating.example : undefined}
				disabled={form.pending}
				onChange={form.rename}
			/>
			{creating && (
				<p className="text-sm text-pretty text-muted-foreground">
					Os cômodos entram depois, no cartão da tipologia.
				</p>
			)}
		</FormDialog>
	);
}
