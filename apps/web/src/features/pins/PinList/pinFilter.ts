import type { PinListItem } from "../api/pins";

export type PinFilter = "pending" | "all";

export function isShown(
	{ status }: Pick<PinListItem, "status">,
	filter: PinFilter,
): boolean {
	return filter === "all" || status === "pending";
}

export function shownPins(
	items: readonly PinListItem[],
	filter: PinFilter,
): PinListItem[] {
	const shown = items.filter((pin) => isShown(pin, filter));
	return [
		...shown.filter(({ status }) => status === "pending"),
		...shown.filter(({ status }) => status === "completed"),
	];
}
