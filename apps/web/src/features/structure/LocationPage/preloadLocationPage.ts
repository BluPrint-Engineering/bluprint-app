import {
	noop,
	type QueryClient,
	type QueryExecuteOptions,
	type QueryKey,
} from "@tanstack/react-query";
import { locationPlansQueryOptions } from "@/features/plans/api/plans";
import { preloadShownPlanImage } from "@/features/plans/PlanView/shownPlan";
import { isProjectId, projectQueryOptions } from "@/features/projects/api";
import {
	disciplinesQueryOptions,
	locationQueryOptions,
	structureQueryOptions,
} from "../api/reads";
import { isLocationId, type LocationSearch, shownTab } from "./origin";

// query() runs with retry off unless the options name one, and the screen's useQuery joins that same fetch
const SCREEN_RETRIES = 3;

function readUnlessCached<TData, TError, TKey extends QueryKey>(
	queryClient: QueryClient,
	options: QueryExecuteOptions<TData, TError, TData, TData, TKey>,
): Promise<TData> {
	return queryClient.query({
		retry: SCREEN_RETRIES,
		...options,
		staleTime: "static",
	});
}

export function preloadLocationPage(
	queryClient: QueryClient,
	{
		projectId,
		locationId,
		search,
	}: { projectId: string; locationId: string; search: LocationSearch },
): void {
	if (!isProjectId(projectId)) return;
	readUnlessCached(queryClient, projectQueryOptions(projectId)).catch(noop);
	readUnlessCached(queryClient, structureQueryOptions(projectId)).catch(noop);
	readUnlessCached(queryClient, disciplinesQueryOptions(projectId)).catch(noop);
	if (!isLocationId(locationId)) return;

	const location = readUnlessCached(
		queryClient,
		locationQueryOptions(projectId, locationId),
	);
	if (search.tab === "local") {
		location.catch(noop);
		return;
	}
	const plans = readUnlessCached(
		queryClient,
		locationPlansQueryOptions(projectId, locationId),
	);
	Promise.all([location, plans]).then(([{ type }, { items }]) => {
		if (shownTab(type, search) === "plan")
			preloadShownPlanImage(items, search.plan);
	}, noop);
}
