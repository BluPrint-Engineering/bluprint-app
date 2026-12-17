import {
	PIN_CONTRACTOR_INVALID,
	PIN_NOT_FOUND,
	PIN_ROOM_INVALID,
	PIN_ROOM_REQUIRED,
	PIN_TITLE_MAX_LENGTH,
	type Pin,
	pinSchema,
} from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { ApiError, apiFetch } from "@/lib/api";
import { pinQueryOptions, planPinsQueryOptions } from "./pins";

export interface PinEditFields {
	pinId: string;
	title: string;
	description: string | null;
	roomId: string | null;
	contractorId: string | null;
}

export function acceptPinEdit(variables: unknown): PinEditFields | undefined {
	if (typeof variables !== "object" || variables === null) return undefined;
	if (!("pinId" in variables) || typeof variables.pinId !== "string") {
		return undefined;
	}
	if (!("title" in variables) || typeof variables.title !== "string") {
		return undefined;
	}
	const description = "description" in variables ? variables.description : null;
	const roomId = "roomId" in variables ? variables.roomId : null;
	const contractorId =
		"contractorId" in variables ? variables.contractorId : null;
	if (
		(description !== null && typeof description !== "string") ||
		(roomId !== null && typeof roomId !== "string") ||
		(contractorId !== null && typeof contractorId !== "string")
	) {
		return undefined;
	}
	return {
		pinId: variables.pinId,
		title: variables.title,
		description,
		roomId,
		contractorId,
	};
}

export function titleError(title: string): string | undefined {
	if (title.trim().length === 0) return "Dê um título ao pin.";
	if (title.trim().length > PIN_TITLE_MAX_LENGTH) {
		return `O título cabe em ${PIN_TITLE_MAX_LENGTH} caracteres.`;
	}
	return undefined;
}

export type PinWriteError =
	| "delivered"
	| "gone"
	| "room"
	| "contractor"
	| "other";

export function pinWriteError(error: unknown): PinWriteError {
	if (!(error instanceof ApiError)) return "other";
	if (isProjectDelivered(error)) return "delivered";
	const code = error.problem?.code;
	if (code === PIN_NOT_FOUND) return "gone";
	if (code === PIN_ROOM_INVALID || code === PIN_ROOM_REQUIRED) return "room";
	if (code === PIN_CONTRACTOR_INVALID) return "contractor";
	return "other";
}

export function patchPin(
	projectId: string,
	fields: PinEditFields,
): Promise<Pin> {
	return apiFetch(`/projects/${projectId}/pins/${fields.pinId}`, pinSchema, {
		method: "PATCH",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			title: fields.title.trim(),
			description: fields.description,
			roomId: fields.roomId,
			contractorId: fields.contractorId,
		}),
	});
}

export function useUpdatePinMutation(projectId: string, planId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		meta: { sessionDraft: "update-pin" },
		mutationFn: (fields: PinEditFields) => patchPin(projectId, fields),
		onSuccess: (pin) => {
			queryClient.setQueryData(
				pinQueryOptions(projectId, pin.id).queryKey,
				pin,
			);
			return queryClient.invalidateQueries({
				queryKey: planPinsQueryOptions(projectId, planId).queryKey,
			});
		},
		onError: (error) => {
			if (!isProjectDelivered(error)) return;
			return queryClient.invalidateQueries({
				queryKey: projectQueryOptions(projectId).queryKey,
			});
		},
	});
}
