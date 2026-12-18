import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@bluprint/shared";
import { CircleCheck } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { z } from "zod";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import {
	PASSWORD_TOO_LONG_MESSAGE,
	PASSWORD_TOO_SHORT_MESSAGE,
} from "../passwordMessages";
import { PasswordInput } from "./PasswordInput";

export const PASSWORDS_DIFFER_MESSAGE = "As senhas não são iguais.";

export const newPasswordSchema = z
	.object({
		password: z
			.string()
			.min(PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT_MESSAGE)
			.max(PASSWORD_MAX_LENGTH, PASSWORD_TOO_LONG_MESSAGE),
		confirmPassword: z.string(),
	})
	.refine((values) => values.confirmPassword === values.password, {
		path: ["confirmPassword"],
		message: PASSWORDS_DIFFER_MESSAGE,
	});

export type NewPasswordValues = z.infer<typeof newPasswordSchema>;

const PASSWORD_HINT = `De ${PASSWORD_MIN_LENGTH} a ${PASSWORD_MAX_LENGTH} caracteres.\nPode ser uma frase.`;

export function NewPasswordFields({
	passwordLabel,
}: {
	passwordLabel: string;
}) {
	const {
		register,
		control,
		formState: { errors },
	} = useFormContext<NewPasswordValues>();
	const [password, confirmPassword] = useWatch({
		control,
		name: ["password", "confirmPassword"],
	});
	const same =
		confirmPassword === password && password.length >= PASSWORD_MIN_LENGTH;

	return (
		<>
			<Field data-invalid={!!errors.password}>
				<FieldLabel htmlFor="password">{passwordLabel}</FieldLabel>
				<PasswordInput
					id="password"
					autoComplete="new-password"
					aria-invalid={!!errors.password}
					aria-describedby={errors.password ? undefined : "password-hint"}
					{...register("password", { deps: "confirmPassword" })}
				/>
				{errors.password ? (
					<FieldError errors={[errors.password]} />
				) : (
					<FieldDescription id="password-hint">
						{PASSWORD_HINT}
					</FieldDescription>
				)}
			</Field>
			<Field data-invalid={!!errors.confirmPassword}>
				<FieldLabel htmlFor="confirm-password">Confirmar senha</FieldLabel>
				<PasswordInput
					id="confirm-password"
					autoComplete="new-password"
					aria-invalid={!!errors.confirmPassword}
					{...register("confirmPassword")}
				/>
				{errors.confirmPassword ? (
					<FieldError errors={[errors.confirmPassword]} />
				) : (
					same && (
						<p
							role="status"
							className="flex items-center gap-1.5 text-sm font-medium text-success"
						>
							<CircleCheck className="size-4" aria-hidden="true" />
							As senhas são iguais
						</p>
					)
				)}
			</Field>
		</>
	);
}
