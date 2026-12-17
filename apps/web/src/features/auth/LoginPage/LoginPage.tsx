import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth";
import { authCardClassName } from "../components/AuthShell";
import { LockedEmailField } from "../components/LockedEmailField";
import { PasswordInput } from "../components/PasswordInput";
import { signInErrorMessage } from "./signInErrorMessage";

const loginFormSchema = z.object({
	email: z.email("Informe um e-mail válido."),
	password: z.string().min(1, "Informe a sua senha."),
});
type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginPage({
	passwordSaved = false,
	invitationEmail,
	onSuccess,
}: {
	passwordSaved?: boolean;
	invitationEmail?: string;
	onSuccess: () => void;
}) {
	const [apiError, setApiError] = useState<string | null>(null);
	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<LoginFormValues>({
		resolver: zodResolver(loginFormSchema),
		defaultValues: { email: invitationEmail ?? "", password: "" },
	});

	async function onSubmit(values: LoginFormValues) {
		setApiError(null);
		try {
			// never rememberMe: false, or the cookie demotes to a browser-session one (ADR 0010)
			const { error } = await authClient.signIn.email({
				email: invitationEmail ?? values.email,
				password: values.password,
			});
			if (error) {
				setApiError(signInErrorMessage(error.code));
				return;
			}
			onSuccess();
		} catch {
			setApiError(signInErrorMessage(undefined));
		}
	}

	return (
		<Card className={authCardClassName}>
			<CardHeader>
				{invitationEmail ? (
					<h1 className="text-2xl font-semibold tracking-tight">Entrar</h1>
				) : (
					<CardTitle>Entrar</CardTitle>
				)}
			</CardHeader>
			<CardContent>
				<form
					onSubmit={handleSubmit(onSubmit)}
					noValidate
					className="grid gap-(--form-gap)"
				>
					{passwordSaved && (
						<Alert className="*:[svg]:text-success">
							<CircleCheck aria-hidden="true" />
							<AlertTitle>Senha nova salva</AlertTitle>
						</Alert>
					)}
					{apiError && (
						<Alert variant="destructive">
							<AlertTitle>Não foi possível entrar</AlertTitle>
							<AlertDescription>{apiError}</AlertDescription>
						</Alert>
					)}
					{invitationEmail ? (
						<LockedEmailField email={invitationEmail} />
					) : (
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
					)}
					<Field data-invalid={!!errors.password}>
						<FieldLabel htmlFor="password">Senha</FieldLabel>
						<PasswordInput
							id="password"
							autoComplete="current-password"
							placeholder="Sua senha"
							aria-invalid={!!errors.password}
							{...register("password")}
						/>
						{errors.password && <FieldError errors={[errors.password]} />}
						<div className="-my-3 flex justify-end">
							<Link
								to="/forgot-password"
								className="flex min-h-(--tap-min) items-center rounded-md text-sm font-medium text-primary underline-offset-3 hover:underline focus-visible:shadow-(--shadow-focus) focus-visible:outline-none"
							>
								Esqueci minha senha
							</Link>
						</div>
					</Field>
					<Button
						type="submit"
						size="lg"
						className="w-full"
						disabled={isSubmitting}
					>
						{isSubmitting ? "Entrando…" : "Entrar"}
					</Button>
				</form>
			</CardContent>
			{!invitationEmail && (
				<CardFooter className="justify-center text-center text-sm text-pretty text-muted-foreground">
					Sem conta? Peça o convite à sua construtora.
				</CardFooter>
			)}
		</Card>
	);
}
