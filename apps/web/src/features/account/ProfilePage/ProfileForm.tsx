import {
	PERSON_NAME_MAX_LENGTH,
	PERSON_NAME_MIN_LENGTH,
} from "@bluprint/shared";
import { type ReactNode, useId, useState } from "react";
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
import { type ProfilePhotoChange, useUpdateProfileMutation } from "../api";
import { LeaveProfileDialog } from "./LeaveProfileDialog";
import { ProfilePhoto } from "./ProfilePhoto";
import { useProfileLeaveGuard } from "./useProfileLeaveGuard";

const NAME_TOO_SHORT = `O nome precisa de pelo menos ${PERSON_NAME_MIN_LENGTH} letras.`;
const SAVE_FAILED =
	"Não foi possível salvar.\nConfira sua conexão e tente de novo.";

function restoredProfile(
	variables: unknown,
): { name: string; photo?: ProfilePhotoChange } | undefined {
	if (
		typeof variables !== "object" ||
		variables === null ||
		!("name" in variables) ||
		typeof variables.name !== "string"
	)
		return undefined;
	if ("photo" in variables) {
		const photo = variables.photo;
		if (photo === "removed") return { name: variables.name, photo };
		if (
			typeof photo === "object" &&
			photo !== null &&
			"dataUrl" in photo &&
			typeof photo.dataUrl === "string"
		)
			return { name: variables.name, photo: { dataUrl: photo.dataUrl } };
	}
	return { name: variables.name };
}

export function ProfileForm({
	user,
	children,
}: {
	user: AccountUser;
	children?: ReactNode;
}) {
	const nameId = useId();
	const restored = useSessionDraft("update-profile", restoredProfile);
	const [name, setName] = useState(restored?.name ?? user.name);
	const [photo, setPhoto] = useState<ProfilePhotoChange | undefined>(
		restored?.photo,
	);
	const update = useUpdateProfileMutation();
	const changed = name.trim() !== user.name || photo !== undefined;
	const tooShort = changed && name.trim().length < PERSON_NAME_MIN_LENGTH;
	const guard = useProfileLeaveGuard(changed);

	function submit() {
		const trimmed = name.trim();
		update.mutate(
			{ name: trimmed, ...(photo ? { photo } : {}) },
			{
				onSuccess: () => {
					setName(trimmed);
					setPhoto(undefined);
					toast("Perfil salvo.");
				},
			},
		);
	}

	return (
		<form
			noValidate
			className="grid gap-(--space-6) md:grid-cols-[200px_minmax(0,var(--content-max))] md:items-start md:gap-14"
			onSubmit={(event) => {
				event.preventDefault();
				if (changed && !tooShort && !update.isPending) submit();
			}}
		>
			<ProfilePhoto
				name={user.name}
				image={photo === "removed" ? null : (photo?.dataUrl ?? user.image)}
				disabled={update.isPending}
				onChange={(next) => {
					update.reset();
					setPhoto(next);
				}}
			/>
			<div className="mx-auto grid w-full max-w-(--content-max) gap-(--form-gap) md:mx-0">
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
				{children}
			</div>
			<LeaveProfileDialog
				open={guard.open}
				onStay={guard.stay}
				onLeave={guard.leave}
			/>
		</form>
	);
}
