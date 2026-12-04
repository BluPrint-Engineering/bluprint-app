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
	const ownCounts = ownLeaf !== undefined && targetIds.includes(ownLeaf);
	const subtree = subtreeDisciplinesQueryOptions(projectId, towerId ?? "");
	const read = useQuery({
		...subtree,
		enabled: towerId !== undefined && needsRead,
	});
	const own = useQuery({
		...locationQueryOptions(projectId, from.id),
		// TanStack Query: with an endless staleTime, isStale is true only from an invalidation until a read lands
		staleTime: Number.POSITIVE_INFINITY,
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
	const failed = [
		...(needsRead && read.isError ? [read] : []),
		...(ownCounts && own.isError ? [own] : []),
	];
	const ownOutdated = ownCounts && own.isStale;
	const status: TargetReading =
		failed.length > 0
			? "failed"
			: (needsRead && !read.data) || ownOutdated
				? "reading"
				: "ready";

	return {
		status,
		retry: () => {
			for (const query of failed) void query.refetch();
		},
		readTowersAgain: () =>
			void queryClient.resetQueries({
				queryKey: ["structure", projectId, "location"],
				predicate: ({ queryKey }) =>
					queryKey.at(-1) === subtree.queryKey.at(-1),
			}),
		reach: (disciplineId: string): Reach => ({
			on: targetIds.filter((id) => appliesAt(disciplineId, id)).length,
			of: targetIds.length,
		}),
	};
}
