import { PIN_MOVE_INVALID, PLAN_NOT_FOUND, pinSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { ApiError, apiFetch } from "@/lib/api";
import { refreshPinCounts } from "./pinReads";
import { pinQueryOptions } from "./pins";
import { pinWriteError } from "./updatePin";

export interface MovablePin {
	id: string;
	number: number;
	title: string;
	disciplineId: string;
	planId: string;
	x: number;
	y: number;
}

export interface MoveTo {
	planId: string;
	x: number;
	y: number;
}

export type MoveError = "delivered" | "gone" | "invalid" | "other";

export function moveError(error: unknown): MoveError {
	if (error instanceof ApiError) {
		const code = error.problem?.code;
		if (code === PIN_MOVE_INVALID) return "invalid";
		if (code === PLAN_NOT_FOUND) return "gone";
	}
	const kind = pinWriteError(error);
	return kind === "delivered" || kind === "gone" ? kind : "other";
}

export function useMovePinMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		// TanStack Query pauses an offline mutation by default; failing it tells the person at once
		networkMode: "always",
		mutationFn: ({ pin, to }: { pin: MovablePin; to: MoveTo }) =>
			apiFetch(`/projects/${projectId}/pins/${pin.id}/move`, pinSchema, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(to),
			}),
		onSuccess: (moved, { pin }) => {
			queryClient.setQueryData(
				pinQueryOptions(projectId, moved.id).queryKey,
				moved,
			);
			refreshPinCounts(queryClient, projectId, pin.planId);
			refreshPinCounts(queryClient, projectId, moved.planId);
		},
		onError: (error, { pin }) => {
			if (isProjectDelivered(error)) {
				void queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
			if (moveError(error) === "gone") {
				refreshPinCounts(queryClient, projectId, pin.planId);
			}
		},
	});
}
