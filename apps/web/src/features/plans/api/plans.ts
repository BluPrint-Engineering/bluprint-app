import { planListSchema } from "@bluprint/shared";
import { queryOptions, useQueryClient } from "@tanstack/react-query";
import { retryUnlessNotFound } from "@/features/structure/api/reads";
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
		retry: retryUnlessNotFound,
	});
}

export function useRereadLocationPlans(projectId: string, locationId: string) {
	const queryClient = useQueryClient();
	return async () => {
		const options = locationPlansQueryOptions(projectId, locationId);
		// TanStack Query joins a read already running, and one the connection paused waits for it to return; the image retry needs a read that settles now
		await queryClient.cancelQueries({
			queryKey: options.queryKey,
			exact: true,
		});
		return queryClient.query({
			...options,
			retry: false,
			networkMode: "always",
		});
	};
}
