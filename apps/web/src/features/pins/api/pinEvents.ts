import { pinEventListSchema } from "@bluprint/shared";
import { queryOptions } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { pinQueryOptions } from "./pins";

export function pinEventsQueryOptions(projectId: string, pinId: string) {
	return queryOptions({
		queryKey: [...pinQueryOptions(projectId, pinId).queryKey, "events"],
		queryFn: ({ signal }) =>
			apiFetch(
				`/projects/${projectId}/pins/${pinId}/events`,
				pinEventListSchema,
				{ signal },
			),
	});
}
