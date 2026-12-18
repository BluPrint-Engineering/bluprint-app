import { CircleAlert } from "lucide-react";
import { TextLines } from "@/components/TextLines";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function RangeInput({
	id,
	label,
	value,
	error,
	describedBy,
	placeholder,
	help,
	numeric,
	onChange,
	onBlur,
	className,
	tour,
}: {
	id: string;
	label: string;
	value: string;
	error: string | undefined;
	describedBy?: string | undefined;
	placeholder?: string;
	help?: string;
	numeric: boolean;
	onChange: (value: string) => void;
	onBlur: () => void;
	className?: string;
	tour?: string;
}) {
	const invalid = error !== undefined || describedBy !== undefined;
	const errorId = error === undefined ? describedBy : `${id}-error`;
	const helpId = help && error === undefined ? `${id}-help` : undefined;
	return (
		<Field
			data-invalid={invalid}
			data-tour={tour}
			className={cn("min-w-0", className)}
		>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<Input
				id={id}
				inputMode={numeric ? "numeric" : "text"}
				autoComplete="off"
				maxLength={numeric ? 3 : 120}
				placeholder={placeholder}
				aria-invalid={invalid}
				aria-describedby={
					[errorId, helpId].filter(Boolean).join(" ") || undefined
				}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				onBlur={onBlur}
			/>
			{error !== undefined && (
				<FieldError id={`${id}-error`} className="flex gap-(--space-1)">
					<CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<TextLines>{error}</TextLines>
				</FieldError>
			)}
			{helpId && <FieldDescription id={helpId}>{help}</FieldDescription>}
		</Field>
	);
}
