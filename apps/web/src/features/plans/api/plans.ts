import { planListSchema } from "@bluprint/shared";
import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export function locationPlansQueryOptions(
	projectId: string,
	locationId: string,
) {
	return queryOptions({
		queryKey: ["plans", projectId, locationId],
		queryFn: ({ signal }) =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}/plans`,
				planListSchema,
				{ signal },
			),
	});
}

export function useRereadLocationPlans(projectId: string, locationId: string) {
	const queryClient = useQueryClient();
	return () =>
		queryClient.fetchQuery({
			...locationPlansQueryOptions(projectId, locationId),
			retry: false,
			// TanStack Query holds an offline read until the connection returns; the image retry must not wait on it
			networkMode: "always",
		});
}
