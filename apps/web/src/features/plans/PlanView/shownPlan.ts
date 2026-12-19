import type { ListedPlan, Plan } from "@bluprint/shared";
import { currentPlans } from "@/features/pins/MovePin/moveTargets";

export function shownPlan<P extends Plan>(
	current: readonly P[],
	planId: string | undefined,
): P | undefined {
	return current.find(({ id }) => id === planId) ?? current[0];
}

export function preloadShownPlanImage(
	plans: readonly ListedPlan[],
	planId: string | undefined,
): void {
	const plan = shownPlan(currentPlans(plans), planId);
	if (plan) new Image().src = plan.imageUrl;
}
