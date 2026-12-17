import type { PinPlan } from "./pin-references.repository";

export function destinationFits(
	pin: { locationId: string; disciplineId: string },
	plan: PinPlan,
): boolean {
	return (
		plan.locationId === pin.locationId &&
		(plan.disciplineType === "general" ||
			plan.disciplineId === pin.disciplineId)
	);
}
