import { comparableRoomName } from "@bluprint/shared";
import {
	type KeyboardEvent,
	type Ref,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import {
	SUGGESTED_ROOMS,
	spellRoom,
	suggestRooms,
} from "../components/roomSuggestions";
import { numberedSuggestions } from "./numberedSuggestions";

const NO_ACTIVE = -1;

export interface RoomSuggestRules {
	value: string;
	onValueChange: (value: string) => void;
	onAdd: (name: string) => void;
	used: readonly string[];
	present: readonly string[];
	duplicateMessage: string;
	maxItems: number;
	maxMessage: string;
	busy: boolean;
	inputRef?: Ref<HTMLInputElement> | undefined;
}

function useForwardedInput(inputRef: Ref<HTMLInputElement> | undefined) {
	const input = useRef<HTMLInputElement | null>(null);
	const setInput = useCallback(
		(node: HTMLInputElement | null) => {
			input.current = node;
			if (typeof inputRef === "function") inputRef(node);
			else if (inputRef) inputRef.current = node;
		},
		[inputRef],
	);
	return { input, setInput };
}

export function useRoomSuggest(listId: string, rules: RoomSuggestRules) {
	const { value, onValueChange, onAdd, used, present, busy, inputRef } = rules;
	const { input, setInput } = useForwardedInput(inputRef);
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(NO_ACTIVE);
	const [refused, setRefused] = useState<string>();

	const suggestions = suggestRooms({
		typed: value,
		suggested: SUGGESTED_ROOMS,
		used,
		present,
	});
	const { choices, numbered } = numberedSuggestions(suggestions);
	const expanded =
		open && (suggestions.groups.length > 0 || suggestions.add !== undefined);
	const activeChoice = expanded ? choices[active] : undefined;
	const activeId =
		activeChoice !== undefined ? `${listId}-choice-${active}` : undefined;

	useEffect(() => {
		if (activeId)
			document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
	}, [activeId]);

	function close() {
		setOpen(false);
		setActive(NO_ACTIVE);
	}

	function confirm(name: string) {
		if (busy) return;
		input.current?.focus();
		close();
		const key = comparableRoomName(name);
		if (present.some((other) => comparableRoomName(other) === key)) {
			setRefused(rules.duplicateMessage);
			return;
		}
		if (present.length >= rules.maxItems) {
			setRefused(rules.maxMessage);
			return;
		}
		setRefused(undefined);
		onValueChange(name);
		onAdd(name);
	}

	function confirmTyped() {
		if (value.trim() === "") return;
		confirm(spellRoom({ typed: value, suggested: SUGGESTED_ROOMS, used }));
	}

	function change(next: string) {
		setRefused(undefined);
		setActive(NO_ACTIVE);
		setOpen(true);
		onValueChange(next);
	}

	function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.nativeEvent.isComposing) return;
		if (event.key === "ArrowDown") {
			event.preventDefault();
			if (value.trim() === "") return;
			if (!expanded) return setOpen(true);
			setActive(Math.min(active + 1, choices.length - 1));
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			if (expanded) setActive(Math.max(active - 1, NO_ACTIVE));
		} else if (event.key === "Escape") {
			if (!expanded) return;
			event.preventDefault();
			event.stopPropagation();
			close();
		} else if (event.key === "Enter") {
			event.preventDefault();
			if (activeChoice !== undefined) confirm(activeChoice);
			else confirmTyped();
		}
	}

	return {
		setInput,
		groups: numbered,
		add: suggestions.add,
		addIndex: choices.length - 1,
		expanded,
		active,
		activeId,
		refused,
		close,
		confirm,
		confirmTyped,
		change,
		onKeyDown,
	};
}
