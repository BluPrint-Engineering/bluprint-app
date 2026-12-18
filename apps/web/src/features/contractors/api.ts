import {
	CONTRACTOR_NAME_TAKEN,
	CONTRACTOR_NOT_FOUND,
	type Contractor,
	type ContractorList,
	comparableRoomName,
	contractorListSchema,
	contractorSchema,
} from "@bluprint/shared";
import {
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api";
import {
	isProjectDelivered,
	isProjectNotFound,
	projectQueryOptions,
} from "../projects/api";

const JSON_HEADERS = { "content-type": "application/json" };

export interface ContractorFields {
	name: string;
	disciplineIds: string[];
}

export interface ContractorCreation extends ContractorFields {
	createdId?: string;
}

export type ContractorEntry = "row" | "menu";

export interface ContractorUpdate extends ContractorFields {
	contractorId: string;
	entry: ContractorEntry;
}

export function contractorsQueryOptions(projectId: string) {
	return queryOptions({
		queryKey: ["contractors", projectId],
		queryFn: () =>
			apiFetch(`/projects/${projectId}/contractors`, contractorListSchema),
		retry: (failures, error) => !isProjectNotFound(error) && failures < 3,
	});
}

export function isContractorNameTaken(error: unknown) {
	return (
		error instanceof ApiError && error.problem?.code === CONTRACTOR_NAME_TAKEN
	);
}

export function isContractorGone(error: unknown) {
	return (
		error instanceof ApiError && error.problem?.code === CONTRACTOR_NOT_FOUND
	);
}

function base(projectId: string) {
	return `/projects/${projectId}/contractors`;
}

function patchContractor(
	projectId: string,
	contractorId: string,
	fields: Partial<ContractorFields>,
) {
	return apiFetch(`${base(projectId)}/${contractorId}`, contractorSchema, {
		method: "PATCH",
		headers: JSON_HEADERS,
		body: JSON.stringify(fields),
	});
}

function listedBefore(a: Contractor, b: Contractor) {
	return (
		Number(b.active) - Number(a.active) ||
		comparableRoomName(a.name).localeCompare(comparableRoomName(b.name))
	);
}

function withSaved(list: ContractorList, saved: Contractor): ContractorList {
	const others = list.items.filter(({ id }) => id !== saved.id);
	return { ...list, items: [...others, saved].sort(listedBefore) };
}

function useContractorMutation<Variables>(
	projectId: string,
	send: (variables: Variables) => Promise<Contractor>,
	kind?: "create-contractor" | "update-contractor",
) {
	const queryClient = useQueryClient();
	return useMutation({
		...(kind && { meta: { sessionDraft: kind } }),
		mutationFn: send,
		onSuccess: (saved) => {
			queryClient.setQueryData(
				contractorsQueryOptions(projectId).queryKey,
				(list) => list && withSaved(list, saved),
			);
		},
		onSettled: () => {
			// not awaited: TanStack Query settles a mutation only after onSettled resolves, so the dialog and its toast would wait for this read and its retries
			void queryClient.invalidateQueries({
				queryKey: contractorsQueryOptions(projectId).queryKey,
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

export function useCreateContractorMutation(projectId: string) {
	return useContractorMutation(
		projectId,
		({ createdId, name, disciplineIds }: ContractorCreation) =>
			createdId
				? patchContractor(projectId, createdId, { name, disciplineIds })
				: apiFetch(base(projectId), contractorSchema, {
						method: "POST",
						headers: JSON_HEADERS,
						body: JSON.stringify({ name }),
					}),
		"create-contractor",
	);
}

export function useUpdateContractorMutation(projectId: string) {
	return useContractorMutation(
		projectId,
		({ contractorId, name, disciplineIds }: ContractorUpdate) =>
			patchContractor(projectId, contractorId, { name, disciplineIds }),
		"update-contractor",
	);
}

export function useSetActiveMutation(projectId: string) {
	return useContractorMutation(
		projectId,
		({ contractorId, active }: { contractorId: string; active: boolean }) =>
			apiFetch(
				`${base(projectId)}/${contractorId}/${active ? "reactivate" : "deactivate"}`,
				contractorSchema,
				{ method: "POST" },
			),
	);
}
