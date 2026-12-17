import type { Pin } from "@bluprint/shared";
import type { QueryClient } from "@tanstack/react-query";
import { pendingPinsKey } from "./pendingPins";
import { type PinListItem, planPinsQueryOptions } from "./pins";

export function changeListedPin(
	queryClient: QueryClient,
	projectId: string,
	pin: Pick<Pin, "id" | "planId">,
	change: (item: PinListItem) => PinListItem | undefined,
) {
	queryClient.setQueryData(
		planPinsQueryOptions(projectId, pin.planId).queryKey,
		(list) =>
			list && {
				...list,
				items: list.items.flatMap((item) => {
					if (item.id !== pin.id) return [item];
					const changed = change(item);
					return changed ? [changed] : [];
				}),
			},
	);
}

export function refreshPinCounts(
	queryClient: QueryClient,
	projectId: string,
	planId: string,
) {
	void queryClient.invalidateQueries({
		queryKey: planPinsQueryOptions(projectId, planId).queryKey,
	});
	void queryClient.invalidateQueries({ queryKey: ["plans", projectId] });
	void queryClient.invalidateQueries({ queryKey: pendingPinsKey(projectId) });
}
