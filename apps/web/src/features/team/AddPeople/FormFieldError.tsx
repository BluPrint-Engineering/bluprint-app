import { CircleAlert } from "lucide-react";
import { FieldError } from "@/components/ui/field";

export function FormFieldError({
	id,
	children,
}: {
	id: string;
	children: string;
}) {
	return (
		<FieldError id={id} className="flex items-center gap-(--space-1)">
			<CircleAlert className="size-4 shrink-0" aria-hidden="true" />
			{children}
		</FieldError>
	);
}
