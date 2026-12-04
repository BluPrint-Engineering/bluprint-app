import type { LocationDetail } from "@bluprint/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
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
	const [createdAt, setCreatedAt] = useState(0);
	const ownLeaf =
		from.type === "unit" || from.type === "common_area" ? from.id : undefined;
	const needsRead = targetIds.some((id) => id !== ownLeaf);
	const ownCounts = ownLeaf !== undefined && targetIds.includes(ownLeaf);
	const subtree = subtreeDisciplinesQueryOptions(projectId, towerId ?? "");
	const read = useQuery({
		...subtree,
		enabled: towerId !== undefined && needsRead,
	});
	const location = locationQueryOptions(projectId, from.id);
	const own = useQuery({ ...location, enabled: false });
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
	const ownOutdated = ownCounts && own.dataUpdatedAt < createdAt;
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
		refreshed: () => {
			setCreatedAt(Date.now());
			return Promise.all([
				queryClient.resetQueries({ queryKey: subtree.queryKey, exact: true }),
				queryClient.refetchQueries(
					{ queryKey: location.queryKey, exact: true, type: "active" },
					{ cancelRefetch: false },
				),
			]);
		},
		reach: (disciplineId: string): Reach => ({
			on: targetIds.filter((id) => appliesAt(disciplineId, id)).length,
			of: targetIds.length,
		}),
	};
}
