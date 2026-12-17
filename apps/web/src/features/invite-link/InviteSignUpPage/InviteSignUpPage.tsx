import {
	PERSON_NAME_MAX_LENGTH,
	PERSON_NAME_MIN_LENGTH,
} from "@bluprint/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert } from "lucide-react";
import { useState } from "react";
import { FormProvider, useForm, useFormContext } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { authCardClassName } from "@/features/auth/components/AuthShell";
import { LockedEmailField } from "@/features/auth/components/LockedEmailField";
import {
	NewPasswordFields,
	newPasswordSchema,
} from "@/features/auth/components/NewPasswordFields";
import { passwordMessage } from "@/features/auth/passwordMessages";
import { invitationProblem, signUpWithInvitation } from "../api";
import { InviteTermsField } from "./InviteTermsField";

const signUpFormSchema = newPasswordSchema.safeExtend({
	name: z
		.string()
		.trim()
		.min(PERSON_NAME_MIN_LENGTH, "Informe o seu nome completo.")
		.max(PERSON_NAME_MAX_LENGTH),
	terms: z
		.boolean()
		.refine((accepted) => accepted, "Aceite os termos para continuar."),
});

type SignUpFormInput = z.input<typeof signUpFormSchema>;

interface InviteSignUpProps {
	token: string;
	email: string;
	onSuccess: () => Promise<void>;
	onExistingAccount: () => void;
	onLinkChanged: () => void;
}

export function InviteSignUpPage({
	token,
	email,
	onSuccess,
	onExistingAccount,
	onLinkChanged,
}: InviteSignUpProps) {
	const [failed, setFailed] = useState(false);
	const form = useForm<SignUpFormInput>({
		resolver: zodResolver(signUpFormSchema),
		defaultValues: {
			name: "",
			password: "",
			confirmPassword: "",
			terms: false,
		},
	});
	const {
		handleSubmit,
		setError,
		formState: { isSubmitting },
	} = form;

	async function submit({ name, password }: SignUpFormInput) {
		setFailed(false);
		try {
			await signUpWithInvitation({ token, name, password });
		} catch (error) {
			const conflict = invitationProblem(error, 409);
			const policyMessage = passwordMessage(invitationProblem(error, 400));
			if (conflict === "ACCOUNT_ALREADY_EXISTS") onExistingAccount();
			else if (conflict === "INVITATION_NOT_OPEN") onLinkChanged();
			else if (policyMessage)
				setError("password", { message: policyMessage }, { shouldFocus: true });
			else setFailed(true);
			return;
		}
		await onSuccess();
	}

	return (
		<Card className={authCardClassName}>
			<CardHeader>
				<h1 className="text-2xl font-semibold tracking-tight">
					Criar sua conta
				</h1>
			</CardHeader>
			<CardContent>
				<FormProvider {...form}>
					<form
						noValidate
						onSubmit={handleSubmit(submit)}
						className="grid gap-(--form-gap)"
					>
						<LockedEmailField email={email} />
						<FullNameField />
						<NewPasswordFields passwordLabel="Senha" />
						<InviteTermsField />
						{failed && (
							<Alert variant="destructive">
								<CircleAlert aria-hidden="true" />
								<AlertTitle>Não foi possível criar a conta</AlertTitle>
							</Alert>
						)}
						<Button type="submit" size="lg" disabled={isSubmitting}>
							{isSubmitting && <Spinner aria-hidden="true" />}
							{isSubmitting ? "Criando conta…" : "Criar conta e entrar"}
						</Button>
					</form>
				</FormProvider>
			</CardContent>
		</Card>
	);
}

function FullNameField() {
	const {
		register,
		formState: {
			errors: { name },
		},
	} = useFormContext<SignUpFormInput>();
	return (
		<Field data-invalid={!!name}>
			<FieldLabel htmlFor="name">Nome completo</FieldLabel>
			<Input
				id="name"
				autoComplete="name"
				placeholder="Como aparece nos relatórios"
				maxLength={PERSON_NAME_MAX_LENGTH}
				aria-invalid={!!name}
				aria-describedby={name ? "invite-name-error" : "invite-name-hint"}
				{...register("name")}
			/>
			{name ? (
				<FieldError id="invite-name-error" errors={[name]} />
			) : (
				<FieldDescription id="invite-name-hint" className="sr-only">
					Como aparece nos relatórios
				</FieldDescription>
			)}
		</Field>
	);
}
