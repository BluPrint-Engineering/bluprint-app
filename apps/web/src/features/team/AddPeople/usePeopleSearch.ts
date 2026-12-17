import {
	type EffectiveRole,
	MIN_PEOPLE_SEARCH_LENGTH,
	type TeamAdditionPerson,
} from "@bluprint/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type KeyboardEvent, useEffect, useState } from "react";
import { teamAdditionPeopleQueryOptions } from "../api";
import { ADMIN, ON_PROJECT_ALREADY } from "./addPeopleText";

const DEBOUNCE_MS = 200;
const NO_ACTIVE = -1;

export interface PersonOption {
	userId: string;
	name: string;
	role: EffectiveRole | undefined;
	off: string | undefined;
}

export type SearchList =
	| { kind: "closed" }
	| { kind: "searching" }
	| { kind: "failed" }
	| { kind: "nobody" }
	| { kind: "found"; options: PersonOption[] };

export interface PeopleSearchRules {
	viewerId: string;
	chosen: ReadonlySet<string>;
	onEveryProject: ReadonlySet<string>;
	onPick: (person: PersonOption & { role: EffectiveRole }) => boolean;
}

function useDebounced(value: string) {
	const [settled, setSettled] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setSettled(value), DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [value]);
	return settled;
}

function optionOf(
	person: TeamAdditionPerson,
	onEveryProject: ReadonlySet<string>,
): PersonOption {
	if (person.role === "admin")
		return { ...person, role: undefined, off: ADMIN };
	const off = onEveryProject.has(person.userId)
		? ON_PROJECT_ALREADY
		: undefined;
	return { ...person, role: person.role, off };
}

function isPickable(
	option: PersonOption,
): option is PersonOption & { role: EffectiveRole } {
	return option.off === undefined && option.role !== undefined;
}

function useSearchList(text: string, open: boolean, rules: PeopleSearchRules) {
	const typed = text.trim();
	const term = useDebounced(typed);
	const enabled = term.length >= MIN_PEOPLE_SEARCH_LENGTH;
	const query = useQuery({
		...teamAdditionPeopleQueryOptions(term),
		enabled,
		placeholderData: keepPreviousData,
	});
	if (!open || typed.length < MIN_PEOPLE_SEARCH_LENGTH) {
		return { kind: "closed" } satisfies SearchList;
	}
	if (query.isError && !query.data) return { kind: "failed" } as const;
	if (!enabled || !query.data) return { kind: "searching" } as const;
	const options = query.data.people
		.filter(
			({ userId }) => userId !== rules.viewerId && !rules.chosen.has(userId),
		)
		.map((person) => optionOf(person, rules.onEveryProject));
	return options.length === 0
		? ({ kind: "nobody" } as const)
		: ({ kind: "found", options } as const);
}

export function usePeopleSearch(listId: string, rules: PeopleSearchRules) {
	const [text, setText] = useState("");
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(NO_ACTIVE);
	const [refused, setRefused] = useState(false);
	const list: SearchList = useSearchList(text, open, rules);
	const pickable = list.kind === "found" ? list.options.filter(isPickable) : [];
	const activeOption = pickable[active];
	const activeId = activeOption
		? `${listId}-${activeOption.userId}`
		: undefined;

	useEffect(() => {
		if (activeId)
			document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
	}, [activeId]);

	function close() {
		setOpen(false);
		setActive(NO_ACTIVE);
	}

	function pick(option: PersonOption) {
		if (!isPickable(option)) return;
		if (!rules.onPick(option)) {
			setRefused(true);
			return;
		}
		setRefused(false);
		setText("");
		setActive(NO_ACTIVE);
	}

	function change(next: string) {
		setRefused(false);
		setActive(NO_ACTIVE);
		setOpen(true);
		setText(next);
	}

	function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.nativeEvent.isComposing) return;
		if (event.key === "ArrowDown") {
			event.preventDefault();
			setOpen(true);
			setActive(Math.min(active + 1, pickable.length - 1));
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			setActive(Math.max(active - 1, NO_ACTIVE));
		} else if (event.key === "Escape" && list.kind !== "closed") {
			event.preventDefault();
			event.stopPropagation();
			close();
		} else if (event.key === "Enter") {
			event.preventDefault();
			const only = pickable.length === 1 ? pickable[0] : undefined;
			const chosen = activeOption ?? only;
			if (chosen) pick(chosen);
		}
	}

	return {
		text,
		list,
		activeId,
		refused,
		expanded: list.kind === "found",
		change,
		close,
		pick,
		onKeyDown,
		optionId: (option: PersonOption) => `${listId}-${option.userId}`,
	};
}
