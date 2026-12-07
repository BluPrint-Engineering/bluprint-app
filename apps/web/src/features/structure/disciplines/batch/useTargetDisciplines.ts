import type { LocationDetail } from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { subtreeDisciplinesQueryOptions } from "../../api/disciplines";
import {
	locationQueryOptions,
	structureQueryOptions,
} from "../../api/structure";
import type { Reach } from "./batchChoices";

// TanStack Query: with an endless staleTime, isStale is true only from an invalidation until a read lands
const STALE_ONLY_WHEN_INVALIDATED = { staleTime: Number.POSITIVE_INFINITY };

export type TargetReading = "ready" | "reading" | "failed";

export function useTargetDisciplines(
	projectId: string,
	towerId: string | undefined,
	targetIds: readonly string[],
	from: LocationDetail,
) {
	const ownLeaf =
		from.type === "unit" || from.type === "common_area" ? from.id : undefined;
	const needsRead = targetIds.some((id) => id !== ownLeaf);
	const ownCounts = ownLeaf !== undefined && targetIds.includes(ownLeaf);
	const read = useQuery({
		...subtreeDisciplinesQueryOptions(projectId, towerId ?? ""),
		enabled: towerId !== undefined && needsRead,
	});
	const own = useQuery({
		...locationQueryOptions(projectId, from.id),
		...STALE_ONLY_WHEN_INVALIDATED,
	});
	const list = useQuery({
		...structureQueryOptions(projectId),
		...STALE_ONLY_WHEN_INVALIDATED,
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
	const listOutdated = needsRead && list.isStale;
	const failed = [
		...(needsRead && read.isError ? [read] : []),
		...(ownCounts && own.isError ? [own] : []),
		...(listOutdated && list.isError ? [list] : []),
	];
	const outdated = (ownCounts && own.isStale) || listOutdated;
	const status: TargetReading =
		failed.length > 0
			? "failed"
			: (needsRead && !read.data) || outdated
				? "reading"
				: "ready";

	return {
		status,
		retry: () => {
			for (const query of failed) void query.refetch();
		},
		reach: (disciplineId: string): Reach => ({
			on: targetIds.filter((id) => appliesAt(disciplineId, id)).length,
			of: targetIds.length,
		}),
	};
}
