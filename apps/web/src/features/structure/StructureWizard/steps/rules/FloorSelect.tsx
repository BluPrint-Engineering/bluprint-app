import { Field, FieldLabel } from "@/components/ui/field";
import type { RuleDraft } from "../../draft/wizardDraftFormat";
import { SELECT } from "../fieldStyles";

export function FloorSelect({
	rule,
	number,
	field,
	label,
	unbounded,
	floors,
	onChange,
}: {
	rule: RuleDraft;
	number: number;
	field: "fromFloor" | "toFloor";
	label: string;
	unbounded: string;
	floors: number[];
	onChange: (floor: number | null) => void;
}) {
	const id = `${rule.key}-${field}`;
	const held = rule[field];
	return (
		<Field>
			<FieldLabel htmlFor={id}>{label}</FieldLabel>
			<select
				id={id}
				aria-label={`${label} da regra ${number}`}
				className={SELECT}
				value={held ?? ""}
				onChange={(event) =>
					onChange(
						event.target.value === "" ? null : Number(event.target.value),
					)
				}
			>
				<option value="">{unbounded}</option>
				{held !== null && !floors.includes(held) && (
					<option value={held} disabled>
						{held}º
					</option>
				)}
				{floors.map((floor) => (
					<option key={floor} value={floor}>
						{floor}º
					</option>
				))}
			</select>
		</Field>
	);
}
