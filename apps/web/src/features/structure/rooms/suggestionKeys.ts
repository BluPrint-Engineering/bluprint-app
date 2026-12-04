import type { KeyboardEvent } from "react";

export const NO_ACTIVE = -1;

export function handleSuggestionKey(
	event: KeyboardEvent<HTMLInputElement>,
	{
		value,
		expanded,
		active,
		lastIndex,
		activeChoice,
		open,
		setActive,
		close,
		confirm,
		confirmTyped,
	}: {
		value: string;
		expanded: boolean;
		active: number;
		lastIndex: number;
		activeChoice: string | undefined;
		open: () => void;
		setActive: (index: number) => void;
		close: () => void;
		confirm: (name: string) => void;
		confirmTyped: () => void;
	},
) {
	if (event.nativeEvent.isComposing) return;
	if (event.key === "ArrowDown") {
		event.preventDefault();
		if (value.trim() === "") return;
		if (!expanded) return open();
		setActive(Math.min(active + 1, lastIndex));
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
