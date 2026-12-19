import type { Discipline, Pin, Plan } from "@bluprint/shared";

export function currentPlans<P extends Plan>(plans: readonly P[]): P[] {
	return plans.filter(({ supersededAt }) => supersededAt === null);
}

export function previousRevisionsOf(
	plan: Pick<Plan, "disciplineId">,
	plans: readonly Plan[],
): Plan[] {
	return plans.filter(
		({ supersededAt, disciplineId }) =>
			supersededAt !== null && disciplineId === plan.disciplineId,
	);
}

export function pendingInRevisions(revisions: readonly Plan[]): number {
	return revisions.reduce((total, { pendingPins }) => total + pendingPins, 0);
}

export function moveTargetsOf(
	pin: Pick<Pin, "planId" | "disciplineId">,
	plans: readonly Plan[],
	catalog: readonly Pick<Discipline, "id" | "type">[],
): Plan[] {
	const general = new Set(
		catalog.filter(({ type }) => type === "general").map(({ id }) => id),
	);
	return currentPlans(plans).filter(
		(plan) =>
			plan.id !== pin.planId &&
			(general.has(plan.disciplineId) ||
				plan.disciplineId === pin.disciplineId),
	);
}
