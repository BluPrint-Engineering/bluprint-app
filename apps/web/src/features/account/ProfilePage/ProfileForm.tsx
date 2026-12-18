import {
	PERSON_NAME_MAX_LENGTH,
	PERSON_NAME_MIN_LENGTH,
} from "@bluprint/shared";
import { useId, useState } from "react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { LockedEmailField } from "@/features/auth/components/LockedEmailField";
import { useSessionDraft } from "@/features/auth/useSessionDraft";
import type { AccountUser } from "../AppLayout/UserMenu";
import { useUpdateProfileMutation } from "../api";
import { LeaveProfileDialog } from "./LeaveProfileDialog";
import { useProfileLeaveGuard } from "./useProfileLeaveGuard";

const NAME_TOO_SHORT = `O nome precisa de pelo menos ${PERSON_NAME_MIN_LENGTH} letras.`;
const SAVE_FAILED =
	"Não foi possível salvar. Confira sua conexão e tente de novo.";

function restoredName(variables: unknown): string | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("name" in variables) || typeof variables.name !== "string")
		return undefined;
	return variables.name;
}

export function ProfileForm({ user }: { user: AccountUser }) {
	const nameId = useId();
	const restored = useSessionDraft("update-profile", restoredName);
	const [name, setName] = useState(restored ?? user.name);
	const update = useUpdateProfileMutation();
	const changed = name.trim() !== user.name;
	const tooShort = changed && name.trim().length < PERSON_NAME_MIN_LENGTH;
	const guard = useProfileLeaveGuard(changed);

	function submit() {
		const trimmed = name.trim();
		update.mutate(
			{ name: trimmed },
			{
				onSuccess: () => {
					setName(trimmed);
					toast("Perfil salvo.");
				},
			},
		);
	}

	return (
		<form
			noValidate
			className="grid max-w-md gap-(--form-gap)"
			onSubmit={(event) => {
				event.preventDefault();
				if (changed && !tooShort && !update.isPending) submit();
			}}
		>
			<Field data-invalid={tooShort}>
				<FieldLabel htmlFor={nameId}>Nome</FieldLabel>
				<Input
					id={nameId}
					autoComplete="name"
					enterKeyHint="done"
					maxLength={PERSON_NAME_MAX_LENGTH}
					value={name}
					disabled={update.isPending}
					aria-invalid={tooShort}
					onChange={(event) => {
						update.reset();
						setName(event.target.value);
					}}
				/>
				{tooShort ? (
					<FieldError>{NAME_TOO_SHORT}</FieldError>
				) : (
					<FieldDescription>
						Aparece para a equipe e nos relatórios.
					</FieldDescription>
				)}
			</Field>
			<LockedEmailField email={user.email} />

			{update.isError && (
				<Alert variant="destructive">
					<AlertDescription>{SAVE_FAILED}</AlertDescription>
				</Alert>
			)}
			<Button
				type="submit"
				size="lg"
				disabled={!changed || tooShort || update.isPending}
				className="w-full md:w-fit"
			>
				{update.isPending && <Spinner aria-hidden="true" />}
				Salvar
			</Button>
			<LeaveProfileDialog
				open={guard.open}
				onStay={guard.stay}
				onLeave={guard.leave}
			/>
		</form>
	);
}
