import type { ReactNode, RefObject } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function ErrorAlert({ children }: { children: ReactNode }) {
	return (
		<Alert variant="destructive">
			<AlertDescription>{children}</AlertDescription>
		</Alert>
	);
}

export function DuplicateForm({
	formId,
	field,
	name,
	onNameChange,
	saving,
	mono,
	error,
	hint,
	failure,
	otherNames,
	count,
	tooLarge,
	onSubmit,
}: {
	formId: string;
	field: RefObject<HTMLInputElement | null>;
	name: string;
	onNameChange: (name: string) => void;
	saving: boolean;
	mono: boolean;
	error: string | undefined;
	hint: string;
	failure: string | undefined;
	otherNames: string | undefined;
	count: ReactNode;
	tooLarge: string | undefined;
	onSubmit: () => void;
}) {
	return (
		<form
			id={formId}
			noValidate
			className="grid gap-(--space-3)"
			onSubmit={(event) => {
				event.preventDefault();
				if (!saving) onSubmit();
			}}
		>
			{failure && <ErrorAlert>{failure}</ErrorAlert>}
			{otherNames && <ErrorAlert>{otherNames}</ErrorAlert>}
			<Field data-invalid={!!error}>
				<FieldLabel htmlFor={`${formId}-name`}>Nome</FieldLabel>
				<Input
					ref={field}
					id={`${formId}-name`}
					autoComplete="off"
					enterKeyHint="done"
					autoFocus
					value={name}
					readOnly={saving}
					aria-invalid={!!error}
					aria-describedby={`${formId}-note`}
					className={cn(mono && "font-mono")}
					onFocus={(event) => event.currentTarget.select()}
					onChange={(event) => onNameChange(event.target.value)}
				/>
				{error ? (
					<FieldError id={`${formId}-note`}>{error}</FieldError>
				) : (
					<FieldDescription id={`${formId}-note`}>{hint}</FieldDescription>
				)}
			</Field>
			{count}
			{tooLarge && <ErrorAlert>{tooLarge}</ErrorAlert>}
		</form>
	);
}
