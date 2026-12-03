import type { LocationDetail } from "@bluprint/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { locationQueryOptions, subtreeDisciplinesQueryOptions } from "../api";
import type { Reach } from "./batchChoices";

export type TargetReading = "ready" | "reading" | "failed";

export function useTargetDisciplines(
	projectId: string,
	towerId: string | undefined,
	targetIds: readonly string[],
	from: LocationDetail,
) {
	const queryClient = useQueryClient();
	const ownLeaf =
		from.type === "unit" || from.type === "common_area" ? from.id : undefined;
	const needsRead = targetIds.some((id) => id !== ownLeaf);
	const subtree = subtreeDisciplinesQueryOptions(projectId, towerId ?? "");
	const read = useQuery({
		...subtree,
		enabled: towerId !== undefined && needsRead,
	});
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
	const status: TargetReading = !needsRead
		? "ready"
		: read.isError
			? "failed"
			: read.data
				? "ready"
				: "reading";

	return {
		status,
		retry: () => void read.refetch(),
		refreshed: () =>
			Promise.all(
				[
					subtree.queryKey,
					locationQueryOptions(projectId, from.id).queryKey,
				].map((queryKey) =>
					queryClient.refetchQueries(
						{ queryKey, exact: true, type: "active" },
						{ cancelRefetch: false },
					),
				),
			),
		reach: (disciplineId: string): Reach => ({
			on: targetIds.filter((id) => appliesAt(disciplineId, id)).length,
			of: targetIds.length,
		}),
	};
}
