import {
	disciplineListSchema,
	locationDetailSchema,
	projectUnitsBalanceSchema,
	roomNamesSchema,
	structureSchema,
	subtreeDisciplinesSchema,
	subtreeRoomsSchema,
	typologyListSchema,
} from "@bluprint/shared";
import {
	type QueryClient,
	type QueryKey,
	queryOptions,
} from "@tanstack/react-query";
import { apiFetch, refetchUnlessJustRead } from "@/lib/api";
import { isNotFound } from "./errors";

export function retryUnlessNotFound(failures: number, error: unknown) {
	return !isNotFound(error) && failures < 3;
}

export function structureQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/structure`, structureSchema),
		retry: retryUnlessNotFound,
		refetchOnMount: refetchUnlessJustRead,
	});
}

export function locationQueryOptions(projectId: string, locationId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "location", locationId],
		queryFn: () =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}`,
				locationDetailSchema,
			),
		retry: retryUnlessNotFound,
		refetchOnMount: refetchUnlessJustRead,
	});
}

export function projectUnitsQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "units"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/units`, projectUnitsBalanceSchema),
		retry: retryUnlessNotFound,
	});
}

export function subtreeRoomsQueryOptions(
	projectId: string,
	locationId: string,
) {
	return queryOptions({
		queryKey: ["structure", projectId, "location", locationId, "subtree-rooms"],
		queryFn: () =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}/subtree-rooms`,
				subtreeRoomsSchema,
			),
		staleTime: 0,
		retry: retryUnlessNotFound,
	});
}

const SUBTREE_DISCIPLINES = "subtree-disciplines";

export const readsSubtreeDisciplines = (queryKey: QueryKey) =>
	queryKey.at(-1) === SUBTREE_DISCIPLINES;

export function readTowersAgain(queryClient: QueryClient, projectId: string) {
	void queryClient.resetQueries({
		queryKey: ["structure", projectId, "location"],
		predicate: ({ queryKey }) => readsSubtreeDisciplines(queryKey),
	});
}

export function subtreeDisciplinesQueryOptions(
	projectId: string,
	locationId: string,
) {
	return queryOptions({
		queryKey: [
			"structure",
			projectId,
			"location",
			locationId,
			SUBTREE_DISCIPLINES,
		],
		// TanStack Query drops a read still on its way when its last observer leaves only if the query function takes the signal
		queryFn: ({ signal }) =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}/subtree-disciplines`,
				subtreeDisciplinesSchema,
				{ signal },
			),
		staleTime: 0,
		gcTime: 0,
		retry: retryUnlessNotFound,
	});
}

export function typologiesQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "typologies"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/typologies`, typologyListSchema),
		retry: retryUnlessNotFound,
	});
}

export function roomNamesQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "room-names"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/room-names`, roomNamesSchema),
		retry: retryUnlessNotFound,
	});
}

export function disciplinesQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "disciplines"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/disciplines`, disciplineListSchema),
		retry: retryUnlessNotFound,
		refetchOnMount: refetchUnlessJustRead,
	});
}

export const JSON_HEADERS = { "content-type": "application/json" };
