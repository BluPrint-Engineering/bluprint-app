import type { Plan } from "@bluprint/shared";
import { fileUrl } from "@/features/files/fileUrl";
import { currentPlans } from "@/features/pins/MovePin/moveTargets";

export function planImageUrl(plan: Pick<Plan, "fileId">): string {
	return fileUrl(plan.fileId);
}

export function shownPlan(
	current: readonly Plan[],
	planId: string | undefined,
): Plan | undefined {
	return current.find(({ id }) => id === planId) ?? current[0];
}

export function preloadShownPlanImage(
	plans: readonly Plan[],
	planId: string | undefined,
): void {
	const plan = shownPlan(currentPlans(plans), planId);
	if (plan) new Image().src = planImageUrl(plan);
}
