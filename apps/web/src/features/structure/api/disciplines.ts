import type {
	CreateDiscipline,
	DisciplineBatch,
	DisciplineList,
	LocationDetail,
} from "@bluprint/shared";
import {
	disciplineBatchResultSchema,
	disciplineSchema,
	locationDisciplinesSchema,
} from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiFetch } from "@/lib/api";
import { isProjectDelivered, projectQueryOptions } from "../../projects/api";
import { disciplinesFailedText } from "../disciplines/disciplinesText";
import { isDisciplineRefusal, isLocationNotFound, isNotFound } from "./errors";
import {
	disciplinesQueryOptions,
	JSON_HEADERS,
	locationQueryOptions,
	readsSubtreeDisciplines,
	readTowersAgain,
	structureQueryOptions,
} from "./reads";

export {
	disciplinesQueryOptions,
	subtreeDisciplinesQueryOptions,
} from "./reads";

export function useSetLocationDisciplineMutation(
	projectId: string,
	location: Pick<LocationDetail, "id" | "type" | "name">,
) {
	const queryClient = useQueryClient();
	const locationKey = locationQueryOptions(projectId, location.id).queryKey;
	return useMutation({
		scope: { id: `location-disciplines:${location.id}` },
		mutationFn: ({
			disciplineId,
			applies,
		}: {
			disciplineId: string;
			applies: boolean;
		}) =>
			apiFetch(
				`/projects/${projectId}/locations/${location.id}/disciplines/${disciplineId}`,
				locationDisciplinesSchema,
				{
					method: "PUT",
					headers: JSON_HEADERS,
					body: JSON.stringify({ applies }),
				},
			),
		onSuccess: ({ disciplines }) => {
			queryClient.setQueryData(
				locationKey,
				(current?: LocationDetail) => current && { ...current, disciplines },
			);
			readTowersAgain(queryClient, projectId);
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
		},
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (isNotFound(error)) {
				return queryClient.invalidateQueries({ queryKey: locationKey });
			}
			if (error instanceof ApiError && error.status === 401) return;
			toast.error(disciplinesFailedText(location));
		},
	});
}

export function useCreateDisciplineMutation(projectId: string) {
	const queryClient = useQueryClient();
	const catalogKey = disciplinesQueryOptions(projectId).queryKey;
	return useMutation({
		meta: { sessionDraft: "create-discipline" },
		mutationFn: (body: CreateDiscipline) =>
			apiFetch(`/projects/${projectId}/disciplines`, disciplineSchema, {
				method: "POST",
				headers: JSON_HEADERS,
				body: JSON.stringify(body),
			}),
		onSuccess: (created) => {
			queryClient.setQueryData(
				catalogKey,
				(catalog?: DisciplineList) =>
					catalog &&
					(catalog.items.some(({ id }) => id === created.id)
						? catalog
						: { items: [...catalog.items, created] }),
			);
			void queryClient.invalidateQueries({ queryKey: catalogKey });
			readTowersAgain(queryClient, projectId);
			void queryClient.invalidateQueries({
				queryKey: ["structure", projectId, "location"],
				predicate: ({ queryKey }) => !readsSubtreeDisciplines(queryKey),
			});
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
		},
		onError: (error, { turnedOnAt }) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (isDisciplineRefusal(error)) {
				return queryClient.invalidateQueries({ queryKey: catalogKey });
			}
			if (turnedOnAt && isNotFound(error)) {
				return queryClient.invalidateQueries({
					queryKey: locationQueryOptions(projectId, turnedOnAt).queryKey,
				});
			}
		},
	});
}

export function useApplyDisciplineBatchMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (batch: DisciplineBatch) =>
			apiFetch(
				`/projects/${projectId}/discipline-batches`,
				disciplineBatchResultSchema,
				{
					method: "POST",
					headers: JSON_HEADERS,
					body: JSON.stringify(batch),
				},
			),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
			return queryClient.invalidateQueries({
				queryKey: ["structure", projectId, "location"],
				predicate: ({ queryKey }) => !readsSubtreeDisciplines(queryKey),
			});
		},
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (isLocationNotFound(error)) {
				return queryClient.invalidateQueries({
					queryKey: structureQueryOptions(projectId).queryKey,
					exact: true,
				});
			}
		},
	});
}
