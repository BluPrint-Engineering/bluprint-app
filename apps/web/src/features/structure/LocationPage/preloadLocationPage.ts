import {
	hashKey,
	noop,
	type QueryClient,
	type QueryKey,
} from "@tanstack/react-query";
import { locationPlansQueryOptions } from "@/features/plans/api/plans";
import { preloadShownPlanImage } from "@/features/plans/PlanView/shownPlan";
import { isProjectId, projectQueryOptions } from "@/features/projects/api";
import { markOpeningRead, PAGE_OPENING_MS } from "@/lib/api";
import {
	disciplinesQueryOptions,
	locationQueryOptions,
	structureQueryOptions,
} from "../api/reads";
import { isLocationId, type LocationSearch, shownTab } from "./origin";

export function preloadLocationPage(
	queryClient: QueryClient,
	{
		projectId,
		locationId,
		search,
		left,
	}: {
		projectId: string;
		locationId: string;
		search: LocationSearch;
		left: AbortSignal;
	},
): void {
	if (!isProjectId(projectId)) return;
	const opening = <T extends { queryKey: QueryKey }>(options: T) => {
		markOpeningRead(hashKey(options.queryKey), left);
		return { ...options, staleTime: PAGE_OPENING_MS };
	};
	queryClient.query(opening(projectQueryOptions(projectId))).catch(noop);
	queryClient.query(opening(structureQueryOptions(projectId))).catch(noop);
	queryClient.query(opening(disciplinesQueryOptions(projectId))).catch(noop);
	if (!isLocationId(locationId)) return;

	const location = queryClient.query(
		opening(locationQueryOptions(projectId, locationId)),
	);
	if (search.tab === "local") {
		location.catch(noop);
		return;
	}
	const plans = queryClient.query(
		opening(locationPlansQueryOptions(projectId, locationId)),
	);
	Promise.all([location, plans]).then(([{ type }, { items }]) => {
		if (!left.aborted && shownTab(type, search) === "plan")
			preloadShownPlanImage(items, search.plan);
	}, noop);
}
