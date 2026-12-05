import {
	type CreateStructureRequest,
	type CreateStructureResult,
	createStructureResultSchema,
	type LocationDetail,
	locationRefSchema,
	type MoveDirection,
	removeLocationResultSchema,
	type Structure,
	type SubtreeRooms,
} from "@bluprint/shared";
import {
	partialMatchKey,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiFetch } from "@/lib/api";
import { organizationUnitsQueryOptions } from "../../account/api";
import {
	availableUnitsOf,
	isProjectDelivered,
	projectQueryOptions,
} from "../../projects/api";
import { moveFailedText } from "../locations/removeText";
import {
	isDisciplineRefusal,
	isRoomGone,
	namesTakenOf,
	typologyNamesTakenOf,
} from "./errors";
import {
	disciplinesQueryOptions,
	locationQueryOptions,
	projectUnitsQueryOptions,
	readsSubtreeDisciplines,
	readTowersAgain,
	roomNamesQueryOptions,
	structureQueryOptions,
	subtreeRoomsQueryOptions,
	typologiesQueryOptions,
} from "./reads";

export {
	locationQueryOptions,
	projectUnitsQueryOptions,
	structureQueryOptions,
	subtreeRoomsQueryOptions,
} from "./reads";

export function isBlankStructure({ towers, commonAreas }: Structure) {
	return towers.length === 0 && commonAreas.length === 0;
}

function postStructure(projectId: string, body: CreateStructureRequest) {
	return apiFetch(
		`/projects/${projectId}/structure`,
		createStructureResultSchema,
		{
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(body),
		},
	);
}

function useStructureCreation<Variables>(
	projectId: string,
	send: (variables: Variables) => Promise<CreateStructureResult>,
	kind?: "create-structure" | "duplicate-location",
) {
	const queryClient = useQueryClient();
	return useMutation({
		...(kind && { meta: { sessionDraft: kind } }),
		mutationFn: send,
		onSuccess: () => {
			const unitsKey = projectUnitsQueryOptions(projectId).queryKey;
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
			void queryClient.invalidateQueries(organizationUnitsQueryOptions);
			void queryClient.invalidateQueries({ queryKey: unitsKey });
			readTowersAgain(queryClient, projectId);
			return queryClient.invalidateQueries({
				queryKey: ["structure", projectId],
				predicate: ({ queryKey }) =>
					!partialMatchKey(queryKey, unitsKey) &&
					!readsSubtreeDisciplines(queryKey),
			});
		},
		onError: (error) => {
			const available = availableUnitsOf(error);
			if (available !== undefined) {
				const { queryKey } = projectUnitsQueryOptions(projectId);
				queryClient.setQueryData(
					queryKey,
					(balance) =>
						balance && {
							...balance,
							used: balance.reserved - available,
							remaining: available,
						},
				);
				return queryClient.invalidateQueries({ queryKey });
			}
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (namesTakenOf(error) !== undefined) {
				return queryClient.invalidateQueries({
					queryKey: ["structure", projectId],
				});
			}
			if (typologyNamesTakenOf(error) !== undefined) {
				return queryClient.invalidateQueries({
					queryKey: typologiesQueryOptions(projectId).queryKey,
				});
			}
			if (isDisciplineRefusal(error)) {
				// TanStack Query keeps the mutation pending until a promise returned here settles.
				void queryClient.invalidateQueries({
					queryKey: disciplinesQueryOptions(projectId).queryKey,
				});
			}
		},
	});
}

export function useCreateStructureMutation(projectId: string) {
	return useStructureCreation(
		projectId,
		(body: CreateStructureRequest & { draft?: unknown; opener?: "menu" }) => {
			const { draft: _draft, opener: _opener, ...plan } = body;
			return postStructure(projectId, plan);
		},
		"create-structure",
	);
}

export function useRecreateStructureMutation(
	projectId: string,
	onUnauthorized?: () => void,
) {
	return useStructureCreation(
		projectId,
		async (body: CreateStructureRequest) => {
			try {
				return await postStructure(projectId, body);
			} catch (error) {
				if (error instanceof ApiError && error.status === 401)
					onUnauthorized?.();
				throw error;
			}
		},
	);
}

export function useDuplicateLocationMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useStructureCreation(
		projectId,
		async ({
			locationId,
			build,
		}: {
			locationId: string;
			name: string;
			build: (below: SubtreeRooms) => CreateStructureRequest;
		}) => {
			const below = await queryClient.fetchQuery(
				subtreeRoomsQueryOptions(projectId, locationId),
			);
			return postStructure(projectId, build(below));
		},
		"duplicate-location",
	);
}

export function useRenameLocationMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		meta: { sessionDraft: "rename-location" },
		mutationFn: ({ locationId, name }: { locationId: string; name: string }) =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}`,
				locationRefSchema,
				{
					method: "PATCH",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ name }),
				},
			),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
			return queryClient.invalidateQueries({
				queryKey: ["structure", projectId],
			});
		},
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
		},
	});
}

export function useMoveLocationMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			locationId,
			direction,
		}: {
			locationId: string;
			direction: MoveDirection;
		}) =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}/move`,
				locationRefSchema,
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ direction }),
				},
			),
		onSuccess: () => {
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
			return queryClient.invalidateQueries({
				queryKey: ["structure", projectId],
			});
		},
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			toast.error(moveFailedText);
		},
	});
}

export function deleteLocation(projectId: string, locationId: string) {
	return apiFetch(
		`/projects/${projectId}/locations/${locationId}`,
		removeLocationResultSchema,
		{ method: "DELETE" },
	);
}

export function useLocationMutation<Variables>(
	projectId: string,
	locationId: string,
	send: (variables: Variables) => Promise<LocationDetail>,
	kind?: "add-room" | "rename-room" | "change-typology",
) {
	const queryClient = useQueryClient();
	return useMutation({
		...(kind && { meta: { sessionDraft: kind } }),
		mutationFn: send,
		onSuccess: (detail) => {
			queryClient.setQueryData(
				locationQueryOptions(projectId, locationId).queryKey,
				detail,
			);
			void queryClient.invalidateQueries({
				queryKey: structureQueryOptions(projectId).queryKey,
				exact: true,
			});
			void queryClient.invalidateQueries({
				queryKey: typologiesQueryOptions(projectId).queryKey,
			});
			void queryClient.invalidateQueries({
				queryKey: roomNamesQueryOptions(projectId).queryKey,
			});
			void queryClient.invalidateQueries({ queryKey: ["projects"] });
		},
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (isRoomGone(error)) {
				return queryClient.invalidateQueries({
					queryKey: locationQueryOptions(projectId, locationId).queryKey,
				});
			}
		},
	});
}
