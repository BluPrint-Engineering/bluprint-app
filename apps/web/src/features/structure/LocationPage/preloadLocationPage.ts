import { noop, type QueryClient } from "@tanstack/react-query";
import { locationPlansQueryOptions } from "@/features/plans/api/plans";
import { preloadShownPlanImage } from "@/features/plans/PlanView/shownPlan";
import { isProjectId, projectQueryOptions } from "@/features/projects/api";
import { PAGE_OPENING_MS } from "@/lib/api";
import {
	disciplinesQueryOptions,
	locationQueryOptions,
	structureQueryOptions,
} from "../api/reads";
import { isLocationId, type LocationSearch, shownTab } from "./origin";

const fresh = { staleTime: PAGE_OPENING_MS };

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
	queryClient
		.query({ ...projectQueryOptions(projectId), ...fresh })
		.catch(noop);
	queryClient
		.query({ ...structureQueryOptions(projectId), ...fresh })
		.catch(noop);
	queryClient
		.query({ ...disciplinesQueryOptions(projectId), ...fresh })
		.catch(noop);
	if (!isLocationId(locationId)) return;

	const location = queryClient.query({
		...locationQueryOptions(projectId, locationId),
		...fresh,
	});
	if (search.tab === "local") {
		location.catch(noop);
		return;
	}
	const plans = queryClient.query({
		...locationPlansQueryOptions(projectId, locationId),
		...fresh,
	});
	Promise.all([location, plans]).then(([{ type }, { items }]) => {
		if (!left.aborted && shownTab(type, search) === "plan")
			preloadShownPlanImage(items, search.plan);
	}, noop);
}
