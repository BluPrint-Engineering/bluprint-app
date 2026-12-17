import { planListSchema } from "@bluprint/shared";
import { queryOptions } from "@tanstack/react-query";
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
