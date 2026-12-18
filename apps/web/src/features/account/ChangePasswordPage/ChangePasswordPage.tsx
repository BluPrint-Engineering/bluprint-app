import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { BackLink, PageMain } from "@/components/PageBand";
import { TitleBand } from "@/components/TitleBand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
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

export function ChangePasswordPage() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const form = useForm<Values>({
		resolver: zodResolver(schema),
		defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
	});
	const change = useMutation({
		mutationFn: ({ currentPassword, password }: Values) =>
			changePassword(currentPassword, password),
		networkMode: "always",
	});
	async function submit(values: Values) {
		change.reset();
		try {
			await change.mutateAsync(values);
		} catch (error) {
			if (error instanceof AuthRequestError && error.status === 401) return;
			if (
				error instanceof AuthRequestError &&
				error.status === 400 &&
				error.code === "INVALID_PASSWORD"
			) {
				form.setError("currentPassword", { message: "Senha incorreta." });
				return;
			}
			const message =
				error instanceof AuthRequestError && error.status === 400
					? passwordMessage(error.code)
					: undefined;
			if (message) form.setError("password", { message });
			return;
		}
		await queryClient.refetchQueries({
			queryKey: sessionQueryOptions.queryKey,
		});
		await navigate({ to: "/profile" });
		toast("Senha trocada. Os outros aparelhos saíram da conta.");
	}
	const genericError =
		change.isError &&
		!(
			change.error instanceof AuthRequestError &&
			(change.error.status === 401 ||
				(change.error.status === 400 &&
					(change.error.code === "INVALID_PASSWORD" ||
						passwordMessage(change.error.code))))
		);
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
						{genericError && (
							<Alert variant="destructive">
								<AlertDescription>
									{change.error instanceof AuthRequestError &&
									change.error.status === 429
										? "Muitas tentativas seguidas. Espere 1 minuto e tente de novo."
										: "Não foi possível trocar a senha. Tente de novo."}
								</AlertDescription>
							</Alert>
						)}
						<Button
							type="submit"
							size="lg"
							className="w-full md:w-fit"
							disabled={change.isPending}
						>
							Salvar senha
						</Button>
					</form>
				</FormProvider>
			</PageMain>
		</>
	);
}
