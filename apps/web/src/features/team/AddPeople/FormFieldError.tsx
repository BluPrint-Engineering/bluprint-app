import { CircleAlert } from "lucide-react";
import { TextLines } from "@/components/TextLines";
import { FieldError } from "@/components/ui/field";

export function FormFieldError({
	id,
	children,
}: {
	id: string;
	children: string;
}) {
	return (
		<FieldError id={id} className="flex items-start gap-(--space-1)">
			<CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
			<TextLines>{children}</TextLines>
		</FieldError>
	);
}
