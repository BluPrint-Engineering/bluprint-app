import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BackLink, PageMain } from "@/components/PageBand";
import { TitleBand } from "@/components/TitleBand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { sessionQueryOptions } from "@/features/auth";
import { AuthRequestError, changePassword } from "@/features/auth/api";
import {
	NewPasswordFields,
	newPasswordSchema,
} from "@/features/auth/components/NewPasswordFields";
import { PasswordInput } from "@/features/auth/components/PasswordInput";
import { passwordMessage } from "@/features/auth/passwordMessages";

const schema = newPasswordSchema.safeExtend({
	currentPassword: z.string().min(1, "Digite a senha atual."),
});
type Values = z.infer<typeof schema>;

const SAVE_FAILED = "Não foi possível trocar a senha.\nTente de novo.";
const TOO_MANY_ATTEMPTS =
	"Muitas tentativas seguidas.\nEspere 1 minuto e tente de novo.";

type Failure =
	| { field: "currentPassword" | "password"; message: string }
	| { alert: string };

function failureOf(error: unknown): Failure | undefined {
	if (!(error instanceof AuthRequestError)) return { alert: SAVE_FAILED };
	if (error.status === 401) return undefined;
	if (error.status === 429) return { alert: TOO_MANY_ATTEMPTS };
	if (error.status === 400 && error.code === "INVALID_PASSWORD")
		return { field: "currentPassword", message: "Senha incorreta." };
	const message =
		error.status === 400 ? passwordMessage(error.code) : undefined;
	return message ? { field: "password", message } : { alert: SAVE_FAILED };
}

export function ChangePasswordPage() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const form = useForm<Values>({
		resolver: zodResolver(schema),
		defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
	});
	const [alertMessage, setAlertMessage] = useState<string | null>(null);
	const change = useMutation({
		mutationFn: ({ currentPassword, password }: Values) =>
			changePassword(currentPassword, password),
		networkMode: "always",
	});
	async function submit(values: Values) {
		setAlertMessage(null);
		try {
			await change.mutateAsync(values);
		} catch (error) {
			const failure = failureOf(error);
			if (failure && "field" in failure)
				form.setError(
					failure.field,
					{ message: failure.message },
					{ shouldFocus: true },
				);
			else setAlertMessage(failure?.alert ?? null);
			return;
		}
		await queryClient.refetchQueries({
			queryKey: sessionQueryOptions.queryKey,
		});
		await navigate({ to: "/profile" });
		toast("Senha trocada.\nOs outros aparelhos saíram da conta.");
	}
	const { isSubmitting } = form.formState;
	return (
		<>
			<TitleBand
				back={<BackLink to="/profile">Meu perfil</BackLink>}
				title="Trocar senha"
				meta={null}
			/>
			<PageMain>
				<FormProvider {...form}>
					<form
						noValidate
						onSubmit={form.handleSubmit(submit)}
						className="grid max-w-md gap-(--form-gap)"
					>
						<Field data-invalid={!!form.formState.errors.currentPassword}>
							<FieldLabel htmlFor="current-password">Senha atual</FieldLabel>
							<PasswordInput
								id="current-password"
								autoComplete="current-password"
								aria-invalid={!!form.formState.errors.currentPassword}
								{...form.register("currentPassword")}
							/>
							{form.formState.errors.currentPassword && (
								<FieldError errors={[form.formState.errors.currentPassword]} />
							)}
						</Field>
						<NewPasswordFields passwordLabel="Nova senha" />
						<p className="text-sm text-muted-foreground">
							Os outros aparelhos saem da conta.
						</p>
						{alertMessage && (
							<Alert variant="destructive">
								<AlertDescription>{alertMessage}</AlertDescription>
							</Alert>
						)}
						<Button
							type="submit"
							size="lg"
							className="w-full md:w-fit"
							disabled={isSubmitting}
						>
							{isSubmitting && <Spinner aria-hidden="true" />}
							Salvar senha
						</Button>
					</form>
				</FormProvider>
			</PageMain>
		</>
	);
}
