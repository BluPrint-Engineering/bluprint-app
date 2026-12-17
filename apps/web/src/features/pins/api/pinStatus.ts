import { type Pin, type PinStatus, pinSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { apiFetch } from "@/lib/api";
import { pinEventsQueryOptions } from "./pinEvents";
import { changeListedPin, refreshPinCounts } from "./pinReads";
import { pinQueryOptions } from "./pins";
import { pinWriteError } from "./updatePin";

export interface StatusChange {
	pin: Pick<Pin, "id" | "planId" | "number">;
	status: PinStatus;
}

function sendStatus(projectId: string, { pin, status }: StatusChange) {
	const action = status === "completed" ? "complete" : "reopen";
	return apiFetch(
		`/projects/${projectId}/pins/${pin.id}/${action}`,
		pinSchema,
		{ method: "POST" },
	);
}

export function usePinStatusMutation(
	projectId: string,
	{
		onSuccess,
		onError,
	}: {
		onSuccess: (change: StatusChange) => void;
		onError: (error: unknown, change: StatusChange) => void;
	},
) {
	const queryClient = useQueryClient();
	return useMutation({
		// TanStack Query pauses an offline mutation by default; failing it tells the person at once
		networkMode: "always",
		mutationFn: (change: StatusChange) => sendStatus(projectId, change),
		onSuccess: (pin, change) => {
			queryClient.setQueryData(
				pinQueryOptions(projectId, pin.id).queryKey,
				pin,
			);
			changeListedPin(queryClient, projectId, pin, (item) => ({
				...item,
				status: pin.status,
			}));
			refreshPinCounts(queryClient, projectId, pin.planId);
			void queryClient.invalidateQueries({
				queryKey: pinEventsQueryOptions(projectId, pin.id).queryKey,
			});
			onSuccess(change);
		},
		onError: (error, change) => {
			if (isProjectDelivered(error)) {
				void queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			} else if (pinWriteError(error) === "gone") {
				refreshPinCounts(queryClient, projectId, change.pin.planId);
			}
			onError(error, change);
		},
	});
}
