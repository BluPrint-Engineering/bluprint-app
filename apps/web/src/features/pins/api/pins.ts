import {
	type Pin,
	type PinList,
	pinListSchema,
	pinSchema,
} from "@bluprint/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export type PinListItem = PinList["items"][number];

export function planPinsQueryOptions(projectId: string, planId: string) {
	return queryOptions({
		queryKey: ["pins", projectId, planId],
		queryFn: ({ signal }) =>
			apiFetch(
				`/projects/${projectId}/plans/${planId}/pins?status=all`,
				pinListSchema,
				{ signal },
			),
	});
}

export function pinQueryOptions(projectId: string, pinId: string) {
	return queryOptions({
		queryKey: ["pins", projectId, "pin", pinId],
		queryFn: ({ signal }) =>
			apiFetch(`/projects/${projectId}/pins/${pinId}`, pinSchema, { signal }),
	});
}

export type { Pin };
