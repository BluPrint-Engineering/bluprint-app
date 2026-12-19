import type { Contractor, Discipline } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { contractorsQueryOptions } from "@/features/contractors/api";
import { disciplinesQueryOptions } from "@/features/structure/api/reads";
import { refetchUnlessJustRead } from "@/lib/api";
import { firstLoadState } from "@/lib/firstLoadState";
import { type PinListItem, planPinsQueryOptions } from "../api/pins";

export interface PlanPins {
	items: readonly PinListItem[];
	catalog: readonly Discipline[];
	contractors: readonly Contractor[];
}

export type PlanPinsRead =
	| { data: PlanPins }
	| {
			data?: undefined;
			state: "loading" | "failed" | "offline";
			retry: () => void;
	  };

export function usePlanPins(projectId: string, planId: string): PlanPinsRead {
	const pins = useQuery(planPinsQueryOptions(projectId, planId));
	const contractors = useQuery(contractorsQueryOptions(projectId));
	const disciplines = useQuery({
		...disciplinesQueryOptions(projectId),
		refetchOnMount: refetchUnlessJustRead,
	});
	if (pins.data && contractors.data && disciplines.data) {
		return {
			data: {
				items: pins.data.items,
				catalog: disciplines.data.items,
				contractors: contractors.data.items,
			},
		};
	}
	const waiting = [pins, contractors, disciplines].filter(({ data }) => !data);
	const states = waiting.map((query) => firstLoadState(query));
	return {
		state: states.includes("failed")
			? "failed"
			: states.includes("offline")
				? "offline"
				: "loading",
		retry: () => {
			for (const query of waiting) void query.refetch();
		},
	};
}
