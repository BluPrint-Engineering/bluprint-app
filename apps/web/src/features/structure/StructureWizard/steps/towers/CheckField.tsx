import { TextLines } from "@/components/TextLines";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";

export function CheckField({
	id,
	label,
	description,
	checked,
	onCheckedChange,
}: {
	id: string;
	label: string;
	description: string;
	checked: boolean;
	onCheckedChange: (checked: boolean) => void;
}) {
	return (
		<Field
			orientation="horizontal"
			className="min-h-(--tap-min) items-start py-(--space-1)"
		>
			<Checkbox
				id={id}
				checked={checked}
				aria-describedby={`${id}-description`}
				onCheckedChange={(value) => onCheckedChange(value === true)}
				className="mt-0.5"
			/>
			<FieldLabel htmlFor={id} className="grid gap-0">
				<span className="font-medium">{label}</span>
				<span
					id={`${id}-description`}
					aria-hidden="true"
					className="text-sm font-normal text-muted-foreground"
				>
					<TextLines>{description}</TextLines>
				</span>
			</FieldLabel>
		</Field>
	);
}
