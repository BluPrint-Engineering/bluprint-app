import { TYPOLOGY_NAME_MAX_LENGTH } from "@bluprint/shared";
import type { ReactNode } from "react";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function NameField({
	id,
	value,
	error,
	example,
	disabled,
	onChange,
}: {
	id: string;
	value: string;
	error: string | undefined;
	example: ReactNode;
	disabled?: boolean;
	onChange: (value: string) => void;
}) {
	return (
		<Field data-invalid={!!error}>
			<FieldLabel htmlFor={`${id}-name`}>Nome</FieldLabel>
			<Input
				id={`${id}-name`}
				autoFocus
				autoComplete="off"
				enterKeyHint="done"
				maxLength={TYPOLOGY_NAME_MAX_LENGTH + 20}
				value={value}
				disabled={disabled}
				aria-invalid={!!error}
				onFocus={(event) => event.currentTarget.select()}
				onChange={(event) => onChange(event.target.value)}
			/>
			{error ? (
				<FieldError>{error}</FieldError>
			) : (
				example && <FieldDescription>{example}</FieldDescription>
			)}
		</Field>
	);
}
