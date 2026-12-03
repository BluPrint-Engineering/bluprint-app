import type { LocationDetail } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { subtreeDisciplinesQueryOptions } from "../api";
import type { Reach } from "./batchChoices";

export type TargetReading = "ready" | "reading" | "failed";

export function useTargetDisciplines(
	projectId: string,
	towerId: string | undefined,
	targetIds: readonly string[],
	from: LocationDetail,
) {
	const read = useQuery({
		...subtreeDisciplinesQueryOptions(projectId, towerId ?? ""),
		enabled: towerId !== undefined,
	});
	const ownLeaf =
		from.type === "unit" || from.type === "common_area" ? from.id : undefined;
	const where = new Map(
		(read.data?.disciplines ?? []).map(({ id, locationIds }) => [
			id,
			new Set(locationIds),
		]),
	);
	const appliesAt = (disciplineId: string, locationId: string) =>
		locationId === ownLeaf
			? from.disciplines.some(
					({ id, applies }) => id === disciplineId && applies,
				)
			: (where.get(disciplineId)?.has(locationId) ?? false);
	const needsRead = targetIds.some((id) => id !== ownLeaf);
	const status: TargetReading =
		!needsRead || read.data ? "ready" : read.isError ? "failed" : "reading";

	return {
		status,
		retry: () => void read.refetch(),
		reach: (disciplineId: string): Reach => ({
			on: targetIds.filter((id) => appliesAt(disciplineId, id)).length,
			of: targetIds.length,
		}),
	};
}
