import { eq } from "drizzle-orm";
import type { FilesWorld } from "./files-support";
import { pin } from "../src/db/schema";

export const projectPendingPath = (projectId: string) =>
	`/api/projects/${projectId}/pending-pins`;

export const locationPendingPath = (projectId: string, locationId: string) =>
	`/api/projects/${projectId}/locations/${locationId}/pending-pins`;

export async function completePin(
	world: FilesWorld,
	id: string,
	userId: string,
) {
	await world.db
		.update(pin)
		.set({
			status: "completed",
			completedAt: new Date(),
			completedBy: userId,
		})
		.where(eq(pin.id, id));
}

export function byId<
	T extends { disciplineId: string } | { locationId: string },
>(items: T[]): T[] {
	return [...items].sort((left, right) => {
		const leftId = "disciplineId" in left ? left.disciplineId : left.locationId;
		const rightId =
			"disciplineId" in right ? right.disciplineId : right.locationId;
		return leftId.localeCompare(rightId);
	});
}
