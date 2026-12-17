import { MAX_PEOPLE_SEARCH_LENGTH } from "@bluprint/shared";
import { useId } from "react";
import { HelpTip } from "@/components/HelpTip";
import { Input } from "@/components/ui/input";
import {
	PARTIAL_EMAIL,
	PEOPLE,
	PEOPLE_HELP,
	SEARCH_PLACEHOLDER,
	TOO_MANY,
} from "./addPeopleText";
import { FormFieldError } from "./FormFieldError";
import { PeopleResults } from "./PeopleResults";
import {
	type PeopleSearchRules,
	type SearchError,
	usePeopleSearch,
} from "./usePeopleSearch";

const ERROR_TEXT: Record<SearchError, string> = {
	"too-many": TOO_MANY,
	partial: PARTIAL_EMAIL,
};

export function PeopleField({
	fixedRole,
	disabled,
	rules,
	children,
}: {
	fixedRole: boolean;
	disabled: boolean;
	rules: PeopleSearchRules;
	children: React.ReactNode;
}) {
	const id = useId();
	const fieldId = `${id}-field`;
	const listId = `${id}-list`;
	const errorId = `${id}-error`;
	const search = usePeopleSearch(listId, rules);

	return (
		<div className="grid gap-(--space-3)">
			<HelpTip
				section={PEOPLE}
				title={
					<label htmlFor={fieldId} className="text-sm font-medium">
						{PEOPLE}
					</label>
				}
			>
				{fixedRole ? PEOPLE_HELP.manager : PEOPLE_HELP.admin}
			</HelpTip>
			<Input
				id={fieldId}
				role="combobox"
				aria-expanded={search.expanded}
				aria-controls={listId}
				aria-autocomplete="list"
				aria-activedescendant={search.activeId}
				aria-invalid={search.error !== undefined || undefined}
				aria-describedby={search.error ? errorId : undefined}
				placeholder={SEARCH_PLACEHOLDER}
				autoComplete="off"
				enterKeyHint="search"
				maxLength={MAX_PEOPLE_SEARCH_LENGTH}
				readOnly={disabled}
				value={search.text}
				onChange={(event) => search.change(event.target.value)}
				onKeyDown={search.onKeyDown}
				onBlur={search.close}
			/>
			{search.list.kind !== "closed" && (
				<PeopleResults
					listId={listId}
					list={search.list}
					activeId={search.activeId}
					inviteId={search.inviteId}
					optionId={search.optionId}
					fixedRole={fixedRole}
					onPick={search.pick}
					onInvite={search.invite}
				/>
			)}
			{search.error && (
				<FormFieldError id={errorId}>{ERROR_TEXT[search.error]}</FormFieldError>
			)}
			{children}
		</div>
	);
}
