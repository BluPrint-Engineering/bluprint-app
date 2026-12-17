import type { Pin } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { ApiError, apiSend } from "@/lib/api";
import { changeListedPin, refreshPinCounts } from "./pinReads";
import { pinWriteError } from "./updatePin";

export type DeletePinError = "delivered" | "gone" | "forbidden" | "other";

export function deletePinError(error: unknown): DeletePinError {
	if (error instanceof ApiError && error.status === 403) return "forbidden";
	const kind = pinWriteError(error);
	return kind === "delivered" || kind === "gone" ? kind : "other";
}

export function useDeletePinMutation(
	projectId: string,
	{
		onSuccess,
		onError,
	}: {
		onSuccess: () => void;
		onError: (kind: DeletePinError) => void;
	},
) {
	const queryClient = useQueryClient();
	return useMutation({
		// TanStack Query pauses an offline mutation by default; failing it tells the person at once
		networkMode: "always",
		mutationFn: (pin: Pick<Pin, "id" | "planId">) =>
			apiSend(`/projects/${projectId}/pins/${pin.id}`, { method: "DELETE" }),
		onSuccess: (_none, pin) => {
			changeListedPin(queryClient, projectId, pin, () => undefined);
			refreshPinCounts(queryClient, projectId, pin.planId);
			onSuccess();
		},
		onError: (error, pin) => {
			const kind = deletePinError(error);
			if (isProjectDelivered(error) || kind === "forbidden") {
				void queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (kind === "gone") refreshPinCounts(queryClient, projectId, pin.planId);
			onError(kind);
		},
	});
}
