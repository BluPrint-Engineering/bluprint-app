import { Check } from "lucide-react";
import type { RoomSuggestionGroupId } from "../components/roomSuggestions";
import type { NumberedSuggestionGroup } from "./numberedSuggestions";
import { SuggestionOption } from "./SuggestionOption";

function groupLabel(id: RoomSuggestionGroupId, presentLabel: string) {
	if (id === "suggested") return "Sugestões";
	if (id === "used") return "Usados nesta obra";
	return presentLabel;
}

export function RoomSuggestionList({
	listId,
	groups,
	add,
	addIndex,
	active,
	presentLabel,
	onChoose,
}: {
	listId: string;
	groups: NumberedSuggestionGroup[];
	add: string | undefined;
	addIndex: number;
	active: number;
	presentLabel: string;
	onChoose: (name: string) => void;
}) {
	return (
		<div
			id={listId}
			role="listbox"
			aria-label="Sugestões de cômodo"
			onMouseDown={(event) => event.preventDefault()}
			className="max-h-64 overflow-y-auto rounded-lg bg-card py-(--space-1) shadow-(--ring-hairline)"
		>
			{groups.map((group) => (
				// biome-ignore lint/a11y/useSemanticElements: a listbox group, not a form fieldset
				<div
					key={group.id}
					role="group"
					aria-labelledby={`${listId}-${group.id}`}
				>
					<div
						id={`${listId}-${group.id}`}
						className="px-(--space-3) pt-(--space-2) pb-(--space-1) text-sm font-semibold text-muted-foreground"
					>
						{groupLabel(group.id, presentLabel)}
					</div>
					{group.items.map(({ name, index }) =>
						index === undefined ? (
							// biome-ignore lint/a11y/useFocusableInteractive: the combobox keeps focus on the input and reaches options by aria-activedescendant
							<div
								key={name}
								role="option"
								aria-selected={false}
								aria-disabled="true"
								className="flex min-h-(--tap-min) items-center gap-(--space-2) px-(--space-3) text-base text-muted-foreground [overflow-wrap:anywhere]"
							>
								<Check className="size-4.5 shrink-0" aria-hidden="true" />
								{name}
							</div>
						) : (
							<SuggestionOption
								key={name}
								id={`${listId}-choice-${index}`}
								name={name}
								selected={index === active}
								onChoose={() => onChoose(name)}
							/>
						),
					)}
				</div>
			))}
			{add !== undefined && (
				<div
					className={
						groups.length > 0
							? "mt-(--space-1) border-t border-border pt-(--space-1)"
							: ""
					}
				>
					<SuggestionOption
						id={`${listId}-choice-${addIndex}`}
						name={`Adicionar “${add}”`}
						selected={addIndex === active}
						onChoose={() => onChoose(add)}
					/>
				</div>
			)}
		</div>
	);
}
