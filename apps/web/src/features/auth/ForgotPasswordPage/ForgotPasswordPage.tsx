import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { BackLink } from "@/components/PageBand";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthRequestError, requestPasswordReset } from "../api";
import { authCardClassName } from "../components/AuthShell";
import { AuthStateBlock } from "../components/AuthStateBlock";

const RATE_LIMITED = 429;

const forgotPasswordSchema = z.object({
	email: z.email("Informe um e-mail válido."),
});
type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

function requestFailureMessage(error: unknown): string {
	return error instanceof AuthRequestError && error.status === RATE_LIMITED
		? "Muitos pedidos seguidos.\nEspere 1 hora e tente de novo."
		: "Confira sua conexão e tente de novo.";
}

export function ForgotPasswordPage() {
	const [sentTo, setSentTo] = useState<string | null>(null);
	return (
		<Card className={authCardClassName}>
			{sentTo === null ? (
				<ForgotPasswordForm onSent={setSentTo} />
			) : (
				<LinkSent email={sentTo} />
			)}
		</Card>
	);
}

function ForgotPasswordForm({ onSent }: { onSent: (email: string) => void }) {
	const [failure, setFailure] = useState<string | null>(null);
	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<ForgotPasswordValues>({
		resolver: zodResolver(forgotPasswordSchema),
		defaultValues: { email: "" },
	});

	async function onSubmit({ email }: ForgotPasswordValues) {
		setFailure(null);
		try {
			await requestPasswordReset(email);
			onSent(email);
		} catch (error) {
			setFailure(requestFailureMessage(error));
		}
	}

	return (
		<>
			<CardHeader className="gap-(--space-2)">
				<BackLink to="/login">Entrar</BackLink>
				<CardTitle>Esqueci minha senha</CardTitle>
				<CardDescription>
					O link para criar uma senha nova chega no seu e-mail.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<form
					onSubmit={handleSubmit(onSubmit)}
					noValidate
					className="grid gap-(--form-gap)"
				>
					{failure && (
						<Alert variant="destructive">
							<AlertTitle>Não foi possível enviar o link</AlertTitle>
							<AlertDescription>{failure}</AlertDescription>
						</Alert>
					)}
					<Field data-invalid={!!errors.email}>
						<FieldLabel htmlFor="email">E-mail</FieldLabel>
						<Input
							id="email"
							type="email"
							inputMode="email"
							autoComplete="email"
							placeholder="voce@construtora.com.br"
							aria-invalid={!!errors.email}
							{...register("email")}
						/>
						{errors.email && <FieldError errors={[errors.email]} />}
					</Field>
					<Button
						type="submit"
						size="lg"
						className="w-full"
						disabled={isSubmitting}
					>
						{isSubmitting ? "Enviando…" : "Enviar link"}
					</Button>
				</form>
			</CardContent>
		</>
	);
}

function LinkSent({ email }: { email: string }) {
	return (
		<CardContent>
			<AuthStateBlock
				icon={Mail}
				title="Confira seu e-mail"
				action={
					<Button asChild variant="outline" size="lg" className="w-full">
						<Link to="/login">Voltar para Entrar</Link>
					</Button>
				}
			>
				Se houver uma conta com{" "}
				<span className="[overflow-wrap:anywhere]">{email}</span>, o link chega
				em alguns minutos.
			</AuthStateBlock>
		</CardContent>
	);
}
