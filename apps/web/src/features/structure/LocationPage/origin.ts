import {
	type LocationDetail,
	locationParamsSchema,
	planParamsSchema,
} from "@bluprint/shared";

export const PROJECT_ORIGIN = "project";

export type LocationTab = "plan" | "local";

export interface LocationSearch {
	from?: string;
	tab?: LocationTab;
	plan?: string;
}

export function isLocationId(id: string) {
	return locationParamsSchema.shape.locationId.safeParse(id).success;
}

export function shownTab(
	type: LocationDetail["type"],
	search: LocationSearch,
): LocationTab | undefined {
	if (type === "tower") return undefined;
	return search.tab ?? (type === "floor" ? "local" : "plan");
}

export function readLocationSearch(
	search: Record<string, unknown>,
): LocationSearch {
	const { from, tab, plan } = search;
	const valid =
		typeof from === "string" &&
		(from === PROJECT_ORIGIN ||
			locationParamsSchema.shape.locationId.safeParse(from).success);
	const planId = planParamsSchema.shape.planId.safeParse(plan).data;
	return {
		...(valid && { from }),
		...((tab === "plan" || tab === "local") && { tab }),
		...(planId && { plan: planId }),
	};
}
