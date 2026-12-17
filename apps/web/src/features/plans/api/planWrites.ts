import { PLAN_NOT_FOUND, planSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { ApiError, apiFetch, apiSend } from "@/lib/api";

export type PlanWriteError =
	| "delivered"
	| "gone"
	| "forbidden"
	| "invalid"
	| "other";

export function planWriteError(error: unknown): PlanWriteError {
	if (isProjectDelivered(error)) return "delivered";
	if (!(error instanceof ApiError)) return "other";
	if (error.problem?.code === PLAN_NOT_FOUND) return "gone";
	if (error.status === 403) return "forbidden";
	if (error.status === 400) return "invalid";
	return "other";
}

function useRefreshAfterFailure(projectId: string) {
	const queryClient = useQueryClient();
	return (error: unknown) => {
		const kind = planWriteError(error);
		if (kind === "delivered" || kind === "forbidden") {
			void queryClient.invalidateQueries({
				queryKey: projectQueryOptions(projectId).queryKey,
			});
		}
		if (kind === "gone") {
			void queryClient.invalidateQueries({ queryKey: ["plans", projectId] });
		}
	};
}

export function useRenamePlanMutation(projectId: string) {
	const queryClient = useQueryClient();
	const refresh = useRefreshAfterFailure(projectId);
	return useMutation({
		meta: { sessionDraft: "rename-plan" },
		// TanStack Query pauses an offline mutation by default; failing it tells the person at once
		networkMode: "always",
		mutationFn: ({ planId, name }: { planId: string; name: string }) =>
			apiFetch(`/projects/${projectId}/plans/${planId}`, planSchema, {
				method: "PATCH",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ name }),
			}),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["plans", projectId] }),
		onError: refresh,
	});
}

export function useDeletePlanMutation(projectId: string) {
	const queryClient = useQueryClient();
	const refresh = useRefreshAfterFailure(projectId);
	return useMutation({
		networkMode: "always",
		mutationFn: (planId: string) =>
			apiSend(`/projects/${projectId}/plans/${planId}`, { method: "DELETE" }),
		onSuccess: (_none, planId) => {
			queryClient.removeQueries({ queryKey: ["pins", projectId, planId] });
			for (const queryKey of [
				["plans", projectId],
				["pending-pins", projectId],
				["projects"],
			]) {
				void queryClient.invalidateQueries({ queryKey });
			}
		},
		onError: refresh,
	});
}
