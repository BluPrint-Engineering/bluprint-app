import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { CircleAlert } from "lucide-react";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthRequestError, resetPassword } from "../api";
import { authCardClassName } from "../components/AuthShell";
import { AuthStateBlock } from "../components/AuthStateBlock";
import {
	NewPasswordFields,
	type NewPasswordValues,
	newPasswordSchema,
} from "../components/NewPasswordFields";
import { passwordMessage } from "../passwordMessages";

const INVALID_TOKEN = "INVALID_TOKEN";

export function ResetPasswordPage({
	token,
	onSaved,
}: {
	token: string;
	onSaved: () => Promise<void>;
}) {
	const [expired, setExpired] = useState(false);
	return (
		<Card className={authCardClassName}>
			{expired ? (
				<ExpiredLink />
			) : (
				<NewPasswordForm
					token={token}
					onSaved={onSaved}
					onExpired={() => setExpired(true)}
				/>
			)}
		</Card>
	);
}

function NewPasswordForm({
	token,
	onSaved,
	onExpired,
}: {
	token: string;
	onSaved: () => Promise<void>;
	onExpired: () => void;
}) {
	const [saveFailed, setSaveFailed] = useState(false);
	const form = useForm<NewPasswordValues>({
		resolver: zodResolver(newPasswordSchema),
		defaultValues: { password: "", confirmPassword: "" },
	});
	const {
		handleSubmit,
		setError,
		formState: { isSubmitting },
	} = form;

	async function onSubmit({ password }: NewPasswordValues) {
		setSaveFailed(false);
		try {
			await resetPassword(token, password);
		} catch (error) {
			const code = error instanceof AuthRequestError ? error.code : undefined;
			const policyMessage = passwordMessage(code);
			if (code === INVALID_TOKEN) onExpired();
			else if (policyMessage)
				setError("password", { message: policyMessage }, { shouldFocus: true });
			else setSaveFailed(true);
			return;
		}
		await onSaved();
	}

	return (
		<>
			<CardHeader>
				<CardTitle>Nova senha</CardTitle>
			</CardHeader>
			<CardContent>
				<FormProvider {...form}>
					<form
						onSubmit={handleSubmit(onSubmit)}
						noValidate
						className="grid gap-(--form-gap)"
					>
						{saveFailed && (
							<Alert variant="destructive">
								<AlertTitle>Não foi possível salvar a senha</AlertTitle>
								<AlertDescription>Tente de novo.</AlertDescription>
							</Alert>
						)}
						<NewPasswordFields passwordLabel="Senha nova" />
						<Button
							type="submit"
							size="lg"
							className="w-full"
							disabled={isSubmitting}
						>
							{isSubmitting ? "Salvando…" : "Salvar"}
						</Button>
					</form>
				</FormProvider>
			</CardContent>
		</>
	);
}

function ExpiredLink() {
	return (
		<CardContent>
			<AuthStateBlock
				icon={CircleAlert}
				title="Este link venceu"
				action={
					<Button asChild size="lg" className="w-full">
						<Link to="/forgot-password">Pedir outro link</Link>
					</Button>
				}
			>
				O link de nova senha vale 1 hora.
			</AuthStateBlock>
		</CardContent>
	);
}
