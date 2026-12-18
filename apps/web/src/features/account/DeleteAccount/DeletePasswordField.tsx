import { useId } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function DeletePasswordField({
	password,
	setPassword,
	wrongPassword,
	error,
}: {
	password: string;
	setPassword: (value: string) => void;
	wrongPassword: boolean;
	error: string | null;
}) {
	const id = useId();
	return (
		<>
			<Field data-invalid={wrongPassword}>
				<FieldLabel htmlFor={id}>Sua senha</FieldLabel>
				<Input
					id={id}
					type="password"
					autoComplete="current-password"
					value={password}
					aria-invalid={wrongPassword}
					onChange={(event) => setPassword(event.target.value)}
				/>
				{wrongPassword && <FieldError>Senha incorreta.</FieldError>}
			</Field>
			{error && (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			)}
		</>
	);
}
