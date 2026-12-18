import { ROOM_NAME_MAX_LENGTH } from "@bluprint/shared";
import { type Ref, useId } from "react";
import { TextLines } from "@/components/TextLines";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { RoomSuggestionList } from "./RoomSuggestionList";
import { useRoomSuggest } from "./useRoomSuggest";

export function RoomSuggestField({
	label,
	ariaLabel,
	placeholder = "Novo cômodo",
	value,
	onValueChange,
	onAdd,
	used,
	present,
	presentLabel,
	duplicateMessage,
	maxItems,
	maxMessage,
	error,
	pending = false,
	disabled = false,
	autoFocus = false,
	inputRef,
}: {
	label?: string;
	ariaLabel?: string;
	placeholder?: string;
	value: string;
	onValueChange: (value: string) => void;
	onAdd: (name: string) => void;
	used: readonly string[];
	present: readonly string[];
	presentLabel: string;
	duplicateMessage: string;
	maxItems: number;
	maxMessage: string;
	error?: string | undefined;
	pending?: boolean;
	disabled?: boolean;
	autoFocus?: boolean;
	inputRef?: Ref<HTMLInputElement>;
}) {
	const generatedId = useId();
	const fieldId = `${generatedId}-field`;
	const listId = `${generatedId}-list`;
	const errorId = `${generatedId}-error`;
	const busy = pending || disabled;
	const suggest = useRoomSuggest(listId, {
		value,
		onValueChange,
		onAdd,
		used,
		present,
		duplicateMessage,
		maxItems,
		maxMessage,
		busy,
		inputRef,
	});
	const shownError = suggest.refused ?? error;

	return (
		<div className="grid gap-(--space-1)">
			<Field data-invalid={shownError !== undefined}>
				{label !== undefined && (
					<FieldLabel htmlFor={fieldId}>{label}</FieldLabel>
				)}
				<div className="flex gap-(--space-2)">
					<Input
						ref={suggest.setInput}
						id={fieldId}
						role="combobox"
						aria-label={ariaLabel}
						aria-expanded={suggest.expanded}
						aria-controls={listId}
						aria-autocomplete="list"
						aria-activedescendant={suggest.activeId}
						aria-invalid={shownError !== undefined}
						aria-describedby={shownError === undefined ? undefined : errorId}
						placeholder={placeholder}
						autoComplete="off"
						autoFocus={autoFocus}
						enterKeyHint="done"
						maxLength={ROOM_NAME_MAX_LENGTH}
						readOnly={pending}
						disabled={disabled}
						value={value}
						onChange={(event) => suggest.change(event.target.value)}
						onKeyDown={suggest.onKeyDown}
						onBlur={suggest.close}
					/>
					<Button
						type="button"
						variant="outline"
						className="text-foreground"
						disabled={busy || value.trim() === ""}
						onClick={suggest.confirmTyped}
					>
						{pending && <Spinner aria-hidden />}
						{pending ? "Adicionando…" : "Adicionar"}
					</Button>
				</div>
			</Field>
			{suggest.expanded && (
				<RoomSuggestionList
					listId={listId}
					groups={suggest.groups}
					add={suggest.add}
					addIndex={suggest.addIndex}
					active={suggest.active}
					presentLabel={presentLabel}
					onChoose={suggest.confirm}
				/>
			)}
			{shownError !== undefined && (
				<p id={errorId} role="alert" className="text-sm text-destructive">
					<TextLines>{shownError}</TextLines>
				</p>
			)}
		</div>
	);
}
