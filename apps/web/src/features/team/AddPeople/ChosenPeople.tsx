import type { DefaultRole } from "@bluprint/shared";
import { useState } from "react";
import { CHOSEN_LABEL } from "./addPeopleText";
import { ChosenRow } from "./ChosenRow";
import { type ChosenRow as Row, rowKey } from "./chosenRows";

export function ChosenPeople({
	rows,
	fixedRole,
	alreadyMember,
	disabled,
	onRole,
	onRemove,
}: {
	rows: readonly Row[];
	fixedRole: boolean;
	alreadyMember: ReadonlySet<string>;
	disabled: boolean;
	onRole: (key: string, role: DefaultRole) => void;
	onRemove: (key: string) => void;
}) {
	const [open, setOpen] = useState<string>();
	if (rows.length === 0) return null;
	return (
		<ul
			aria-label={CHOSEN_LABEL}
			className="overflow-hidden rounded-xl bg-card shadow-(--ring-hairline)"
		>
			{rows.map((row) => {
				const key = rowKey(row);
				return (
					<ChosenRow
						key={key}
						row={row}
						fixedRole={fixedRole}
						alreadyMember={alreadyMember.has(key)}
						open={open === key && !disabled}
						disabled={disabled}
						onOpen={() => setOpen(open === key ? undefined : key)}
						onRole={(role) => {
							onRole(key, role);
							setOpen(undefined);
						}}
						onRemove={() => onRemove(key)}
					/>
				);
			})}
		</ul>
	);
}
