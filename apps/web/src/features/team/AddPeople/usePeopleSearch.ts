import {
	type EffectiveRole,
	invitationEmailSchema,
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
	image: string | null;
	role: EffectiveRole | undefined;
	off: string | undefined;
}

export type SearchList =
	| { kind: "closed" }
	| { kind: "searching" }
	| { kind: "failed" }
	| { kind: "nobody" }
	| { kind: "partial" }
	| { kind: "invite"; email: string }
	| { kind: "found"; options: PersonOption[] };

export type SearchError = "too-many" | "partial";

export interface PeopleSearchRules {
	viewerId: string;
	chosen: ReadonlySet<string>;
	onEveryProject: ReadonlySet<string>;
	onPick: (person: PersonOption & { role: EffectiveRole }) => boolean;
	onInvite: (email: string) => boolean;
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

function nobodyFor(typed: string, chosen: ReadonlySet<string>): SearchList {
	const email = invitationEmailSchema.safeParse(typed);
	if (email.success) {
		return chosen.has(email.data)
			? { kind: "nobody" }
			: { kind: "invite", email: email.data };
	}
	return typed.includes("@") ? { kind: "partial" } : { kind: "nobody" };
}

function useSearchList(
	text: string,
	open: boolean,
	rules: PeopleSearchRules,
): SearchList {
	const typed = text.trim();
	const term = useDebounced(typed);
	const enabled = term.length >= MIN_PEOPLE_SEARCH_LENGTH;
	const query = useQuery({
		...teamAdditionPeopleQueryOptions(term),
		enabled,
		placeholderData: keepPreviousData,
	});
	if (!open || typed.length < MIN_PEOPLE_SEARCH_LENGTH) {
		return { kind: "closed" };
	}
	if (query.isError && !query.data) return { kind: "failed" };
	if (!enabled || !query.data) return { kind: "searching" };
	const settled = !query.isPlaceholderData && term === typed;
	if (query.data.people.length === 0) {
		return settled ? nobodyFor(typed, rules.chosen) : { kind: "searching" };
	}
	const options = query.data.people
		.filter(
			({ userId }) => userId !== rules.viewerId && !rules.chosen.has(userId),
		)
		.map((person) => optionOf(person, rules.onEveryProject));
	return options.length === 0 ? { kind: "nobody" } : { kind: "found", options };
}

function nextActive(key: string, active: number, count: number) {
	if (key === "ArrowDown") return Math.min(active + 1, count - 1);
	return Math.max(active - 1, NO_ACTIVE);
}

export function usePeopleSearch(listId: string, rules: PeopleSearchRules) {
	const [text, setText] = useState("");
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(NO_ACTIVE);
	const [error, setError] = useState<SearchError>();
	const list = useSearchList(text, open, rules);
	const pickable = list.kind === "found" ? list.options.filter(isPickable) : [];
	const activeOption = pickable[active];
	const inviteId = `${listId}-invite`;
	const activeId =
		list.kind === "invite"
			? active === 0
				? inviteId
				: undefined
			: activeOption && `${listId}-${activeOption.userId}`;

	useEffect(() => {
		if (activeId)
			document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
	}, [activeId]);

	function close() {
		setOpen(false);
		setActive(NO_ACTIVE);
	}

	function done(taken: boolean) {
		if (!taken) return setError("too-many");
		setError(undefined);
		setText("");
		setActive(NO_ACTIVE);
	}

	function pick(option: PersonOption) {
		if (isPickable(option)) done(rules.onPick(option));
	}

	function change(next: string) {
		setError(undefined);
		setActive(NO_ACTIVE);
		setOpen(true);
		setText(next);
	}

	function enter() {
		if (list.kind === "invite") return done(rules.onInvite(list.email));
		if (list.kind === "partial") {
			close();
			return setError("partial");
		}
		const chosen = activeOption ?? (pickable.length === 1 && pickable[0]);
		if (chosen) pick(chosen);
	}

	function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.nativeEvent.isComposing) return;
		const count = list.kind === "invite" ? 1 : pickable.length;
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			if (event.key === "ArrowDown") setOpen(true);
			setActive(nextActive(event.key, active, count));
		} else if (event.key === "Escape" && list.kind !== "closed") {
			event.preventDefault();
			event.stopPropagation();
			close();
		} else if (event.key === "Enter") {
			event.preventDefault();
			enter();
		}
	}

	return {
		text,
		list,
		activeId,
		error,
		expanded: list.kind === "found" || list.kind === "invite",
		change,
		close,
		pick,
		invite: (email: string) => done(rules.onInvite(email)),
		onKeyDown,
		inviteId,
		optionId: (option: PersonOption) => `${listId}-${option.userId}`,
	};
}
