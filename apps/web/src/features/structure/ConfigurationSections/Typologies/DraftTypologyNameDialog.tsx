import { sameRoomName, type TypologyLocationType } from "@bluprint/shared";
import { useId, useState } from "react";
import { FormDialog } from "../../components/FormDialog";
import {
	TYPOLOGY_NAME_TAKEN_TEXT,
	typologyNameError,
} from "../../components/typologyNames";
import { NameField } from "./NameField";
import { CREATE_TEXT } from "./typologyNameTarget";

export function DraftTypologyNameDialog({
	locationType,
	takenNames,
	onClose,
	onCreate,
	returnFocus,
}: {
	locationType: TypologyLocationType;
	takenNames: readonly string[];
	onClose: () => void;
	onCreate: (name: string) => void;
	returnFocus: () => HTMLElement | null | undefined;
}) {
	const fieldId = useId();
	const [name, setName] = useState("");
	const [error, setError] = useState<string>();
	const creating = CREATE_TEXT[locationType];

	function submit() {
		const invalid = typologyNameError(name);
		if (invalid) return setError(invalid);
		const trimmed = name.trim();
		if (takenNames.some((taken) => sameRoomName(taken, trimmed))) {
			return setError(TYPOLOGY_NAME_TAKEN_TEXT);
		}
		onCreate(trimmed);
		onClose();
	}

	return (
		<FormDialog
			title={creating.title}
			submitLabel="Criar"
			pendingLabel="Criando…"
			pending={false}
			formId={fieldId}
			onSubmit={submit}
			onClose={onClose}
			returnFocus={returnFocus}
		>
			<NameField
				id={fieldId}
				value={name}
				error={error}
				example={creating.example}
				onChange={(value) => {
					setError(undefined);
					setName(value);
				}}
			/>
			<p className="text-sm text-pretty text-muted-foreground">
				Os cômodos entram depois, no cartão da tipologia.
			</p>
		</FormDialog>
	);
}
