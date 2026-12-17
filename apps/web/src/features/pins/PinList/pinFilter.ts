import type { PinListItem } from "../api/pins";

export type PinFilter = "pending" | "all";

export function shownPins(
	items: readonly PinListItem[],
	filter: PinFilter,
): PinListItem[] {
	const pending = items.filter(({ status }) => status === "pending");
	if (filter === "pending") return pending;
	return [...pending, ...items.filter(({ status }) => status === "completed")];
}
