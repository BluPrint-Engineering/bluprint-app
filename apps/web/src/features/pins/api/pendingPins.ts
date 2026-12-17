import {
	disciplinePendingCountsSchema,
	locationPendingCountsSchema,
} from "@bluprint/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export function pendingPinsKey(projectId: string) {
	return ["pending-pins", projectId] as const;
}

function byId<T extends { pendingPins: number }>(
	items: readonly T[],
	id: (item: T) => string,
): ReadonlyMap<string, number> {
	return new Map(items.map((item) => [id(item), item.pendingPins]));
}

export function projectPendingPinsQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: pendingPinsKey(projectId),
		queryFn: async ({ signal }) => {
			const { items } = await apiFetch(
				`/projects/${projectId}/pending-pins`,
				locationPendingCountsSchema,
				{ signal },
			);
			return byId(items, (item) => item.locationId);
		},
	});
}

export function locationPendingPinsQueryOptions(
	projectId: string,
	locationId: string,
) {
	return queryOptions({
		queryKey: [...pendingPinsKey(projectId), locationId],
		queryFn: async ({ signal }) => {
			const { items } = await apiFetch(
				`/projects/${projectId}/locations/${locationId}/pending-pins`,
				disciplinePendingCountsSchema,
				{ signal },
			);
			return byId(items, (item) => item.disciplineId);
		},
	});
}
