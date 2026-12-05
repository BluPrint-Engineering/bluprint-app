import {
	type CreateTypology,
	locationDetailSchema,
	type Typology,
	typologyListSchema,
	typologySchema,
	type UpdateTypology,
	updateTypologyResultSchema,
} from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { isProjectDelivered, projectQueryOptions } from "../../projects/api";
import { isTypologyChanged, isTypologyGone } from "./errors";
import {
	JSON_HEADERS,
	structureQueryOptions,
	typologiesQueryOptions,
} from "./reads";
import { useLocationMutation } from "./structure";

export { typologiesQueryOptions } from "./reads";

export function useTypologyNow(projectId: string) {
	const queryClient = useQueryClient();
	return (typologyId: string) =>
		queryClient
			.getQueryData(typologiesQueryOptions(projectId).queryKey)
			?.typologies.find(({ id }) => id === typologyId);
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
