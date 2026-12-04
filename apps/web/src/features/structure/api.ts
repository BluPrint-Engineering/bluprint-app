import {
	type AddRoom,
	type CreateDiscipline,
	type CreateStructureRequest,
	type CreateStructureResult,
	type CreateTypology,
	createStructureResultSchema,
	DISCIPLINE_LIMIT_REACHED,
	DISCIPLINE_NAME_TAKEN,
	type DisciplineBatch,
	type DisciplineList,
	disciplineBatchResultSchema,
	disciplineListSchema,
	disciplineSchema,
	LOCATION_NAME_TAKEN,
	LOCATION_NOT_FOUND,
	type LocationDetail,
	locationDetailSchema,
	locationDisciplinesSchema,
	locationRefSchema,
	type MoveDirection,
	PROJECT_NOT_FOUND,
	projectUnitsBalanceSchema,
	ROOM_NAME_TAKEN,
	ROOM_NOT_FOUND,
	removeLocationResultSchema,
	roomNamesSchema,
	type Structure,
	type SubtreeRooms,
	structureSchema,
	subtreeDisciplinesSchema,
	subtreeRoomsSchema,
	TYPOLOGY_CHANGED,
	TYPOLOGY_IN_USE,
	TYPOLOGY_NAME_TAKEN,
	TYPOLOGY_NOT_FOUND,
	type Typology,
	typologyListSchema,
	typologySchema,
	type UpdateTypology,
	updateTypologyResultSchema,
} from "@bluprint/shared";
import {
	partialMatchKey,
	type QueryClient,
	type QueryKey,
	queryOptions,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiFetch } from "@/lib/api";
import { organizationUnitsQueryOptions } from "../account/api";
import {
	availableUnitsOf,
	isProjectDelivered,
	projectQueryOptions,
} from "../projects/api";
import { disciplinesFailedText } from "./disciplinesText";
import { moveFailedText } from "./removeText";

export function isNotFound(error: unknown) {
	return (
		error instanceof ApiError &&
		(error.problem?.code === PROJECT_NOT_FOUND ||
			error.problem?.code === LOCATION_NOT_FOUND)
	);
}

function retryUnlessNotFound(failures: number, error: unknown) {
	return !isNotFound(error) && failures < 3;
}

export function structureQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/structure`, structureSchema),
		retry: retryUnlessNotFound,
	});
}

export function isBlankStructure({ towers, commonAreas }: Structure) {
	return towers.length === 0 && commonAreas.length === 0;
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

export function namesTakenOf(error: unknown): string[] | undefined {
	return error instanceof ApiError &&
		error.problem?.code === LOCATION_NAME_TAKEN
		? (error.problem.names ?? [])
		: undefined;
}

export function typologyNamesTakenOf(error: unknown): string[] | undefined {
	return error instanceof ApiError &&
		error.problem?.code === TYPOLOGY_NAME_TAKEN
		? (error.problem.names ?? [])
		: undefined;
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

const readsSubtreeDisciplines = (queryKey: QueryKey) =>
	queryKey.at(-1) === SUBTREE_DISCIPLINES;

function readTowersAgain(queryClient: QueryClient, projectId: string) {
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

export function typologiesQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "typologies"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/typologies`, typologyListSchema),
		retry: retryUnlessNotFound,
	});
}

export function isTypologyChanged(error: unknown) {
	return error instanceof ApiError && error.problem?.code === TYPOLOGY_CHANGED;
}

export function isTypologyGone(error: unknown) {
	return (
		error instanceof ApiError && error.problem?.code === TYPOLOGY_NOT_FOUND
	);
}

export function useTypologyNow(projectId: string) {
	const queryClient = useQueryClient();
	return (typologyId: string) =>
		queryClient
			.getQueryData(typologiesQueryOptions(projectId).queryKey)
			?.typologies.find(({ id }) => id === typologyId);
}

export function roomNamesQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "room-names"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/room-names`, roomNamesSchema),
		retry: retryUnlessNotFound,
	});
}

const NO_ROOM_NAMES: string[] = [];

export function useRoomNames(projectId: string): string[] {
	return (
		useQuery(roomNamesQueryOptions(projectId)).data?.names ?? NO_ROOM_NAMES
	);
}

export function isTypologyInUse(error: unknown) {
	return error instanceof ApiError && error.problem?.code === TYPOLOGY_IN_USE;
}

export function roomNamesTakenOf(error: unknown): string[] | undefined {
	return error instanceof ApiError && error.problem?.code === ROOM_NAME_TAKEN
		? (error.problem.names ?? [])
		: undefined;
}

export function isRoomNameTaken(error: unknown) {
	return error instanceof ApiError && error.problem?.code === ROOM_NAME_TAKEN;
}

export function isRoomGone(error: unknown) {
	return (
		error instanceof ApiError &&
		(error.problem?.code === ROOM_NOT_FOUND ||
			error.problem?.code === LOCATION_NOT_FOUND)
	);
}

const JSON_HEADERS = { "content-type": "application/json" };

function useLocationMutation<Variables>(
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

export function disciplinesQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["structure", projectId, "disciplines"],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/disciplines`, disciplineListSchema),
		retry: retryUnlessNotFound,
	});
}

export function disciplineNameTakenOf(error: unknown): string | undefined {
	return error instanceof ApiError &&
		error.problem?.code === DISCIPLINE_NAME_TAKEN
		? error.problem.name
		: undefined;
}

export function refusedDisciplineIdOf(error: unknown): string | undefined {
	return error instanceof ApiError &&
		error.problem?.code === DISCIPLINE_NAME_TAKEN
		? error.problem.disciplineId
		: undefined;
}

export function isDisciplineLimitReached(error: unknown) {
	return (
		error instanceof ApiError &&
		error.problem?.code === DISCIPLINE_LIMIT_REACHED
	);
}

export function isDisciplineRefusal(error: unknown) {
	return (
		disciplineNameTakenOf(error) !== undefined ||
		isDisciplineLimitReached(error)
	);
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
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (isDisciplineRefusal(error)) {
				return queryClient.invalidateQueries({ queryKey: catalogKey });
			}
		},
	});
}

export function useAddRoomMutation(projectId: string, locationId: string) {
	return useLocationMutation(
		projectId,
		locationId,
		(body: AddRoom) =>
			apiFetch(
				`/projects/${projectId}/locations/${locationId}/rooms`,
				locationDetailSchema,
				{
					method: "POST",
					headers: JSON_HEADERS,
					body: JSON.stringify(body),
				},
			),
		"add-room",
	);
}

export function useRenameRoomMutation(projectId: string, locationId: string) {
	return useLocationMutation(
		projectId,
		locationId,
		({ roomId, name }: { roomId: string; name: string }) =>
			apiFetch(`/projects/${projectId}/rooms/${roomId}`, locationDetailSchema, {
				method: "PATCH",
				headers: JSON_HEADERS,
				body: JSON.stringify({ name }),
			}),
		"rename-room",
	);
}

export function useRemoveRoomMutation(projectId: string, locationId: string) {
	return useLocationMutation(projectId, locationId, (roomId: string) =>
		apiFetch(`/projects/${projectId}/rooms/${roomId}`, locationDetailSchema, {
			method: "DELETE",
		}),
	);
}

export function useGiveRoomBackMutation(projectId: string, unitId: string) {
	return useLocationMutation(projectId, unitId, (typologyRoomId: string) =>
		apiFetch(
			`/projects/${projectId}/locations/${unitId}/dropped-rooms/${typologyRoomId}`,
			locationDetailSchema,
			{ method: "DELETE" },
		),
	);
}

export function useChangeTypologyMutation(projectId: string, unitId: string) {
	return useLocationMutation(
		projectId,
		unitId,
		(typologyId: string | null) =>
			apiFetch(
				`/projects/${projectId}/locations/${unitId}/typology`,
				locationDetailSchema,
				{
					method: "PUT",
					headers: JSON_HEADERS,
					body: JSON.stringify({ typologyId }),
				},
			),
		"change-typology",
	);
}

export function useResetTypologyMutation(projectId: string, unitId: string) {
	return useLocationMutation(projectId, unitId, () =>
		apiFetch(
			`/projects/${projectId}/locations/${unitId}/typology/reset`,
			locationDetailSchema,
			{ method: "POST" },
		),
	);
}

function useTypologyMutation<Variables, Result>(
	projectId: string,
	send: (variables: Variables) => Promise<Result>,
	kind?: "create-typology" | "copy-typology" | "update-typology",
) {
	const queryClient = useQueryClient();
	return useMutation({
		...(kind && { meta: { sessionDraft: kind } }),
		mutationFn: send,
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({
					queryKey: structureQueryOptions(projectId).queryKey,
				}),
				queryClient.invalidateQueries({ queryKey: ["projects"] }),
			]),
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
		},
	});
}

function useTypologyCreation<Variables>(
	projectId: string,
	toBody: (variables: Variables) => CreateTypology,
	kind: "create-typology" | "copy-typology",
) {
	const queryClient = useQueryClient();
	return useTypologyMutation(
		projectId,
		async (variables: Variables) => {
			const created = await apiFetch(
				`/projects/${projectId}/typologies`,
				typologySchema,
				{
					method: "POST",
					headers: JSON_HEADERS,
					body: JSON.stringify(toBody(variables)),
				},
			);
			queryClient.setQueryData(
				typologiesQueryOptions(projectId).queryKey,
				(current) =>
					current && !current.typologies.some(({ id }) => id === created.id)
						? { typologies: [...current.typologies, created] }
						: current,
			);
			return created;
		},
		kind,
	);
}

export function useCreateTypologyMutation(projectId: string) {
	return useTypologyCreation(
		projectId,
		(body: CreateTypology) => body,
		"create-typology",
	);
}

export interface CopyTypology extends CreateTypology {
	copy: { typologyId: string; name: string };
}

export function useCopyTypologyMutation(projectId: string) {
	return useTypologyCreation(
		projectId,
		({ copy: _copy, ...body }: CopyTypology) => body,
		"copy-typology",
	);
}

export function useUpdateTypologyMutation(
	projectId: string,
	onGone?: (typology: Typology) => void,
) {
	const queryClient = useQueryClient();
	const now = useTypologyNow(projectId);
	return useTypologyMutation(
		projectId,
		async ({
			typologyId,
			...body
		}: { typologyId: string } & UpdateTypology) => {
			const known = now(typologyId);
			const reload = () =>
				queryClient.fetchQuery({
					...typologiesQueryOptions(projectId),
					staleTime: 0,
				});
			const result = await apiFetch(
				`/projects/${projectId}/typologies/${typologyId}`,
				updateTypologyResultSchema,
				{
					method: "PATCH",
					headers: JSON_HEADERS,
					body: JSON.stringify(body),
				},
			).catch(async (error: unknown) => {
				if (isTypologyChanged(error)) await reload();
				if (isTypologyGone(error)) {
					await reload().catch(() => undefined);
					if (known) onGone?.(known);
				}
				throw error;
			});
			queryClient.setQueryData(
				typologiesQueryOptions(projectId).queryKey,
				(current) =>
					current && {
						typologies: current.typologies.map((typology) =>
							typology.id === result.typology.id ? result.typology : typology,
						),
					},
			);
			return result;
		},
		"update-typology",
	);
}

export function useDeleteTypologyMutation(projectId: string) {
	return useTypologyMutation(projectId, (typologyId: string) =>
		apiFetch(
			`/projects/${projectId}/typologies/${typologyId}`,
			typologyListSchema,
			{ method: "DELETE" },
		),
	);
}

export function isLocationNotFound(error: unknown) {
	return (
		error instanceof ApiError && error.problem?.code === LOCATION_NOT_FOUND
	);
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
