import { type MovePin, type Pin, pinSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { contractorsQueryOptions } from "@/features/contractors/api";
import { apiFetch } from "@/lib/api";
import { refreshRefusedChoices, savePinKey } from "./createPin";
import { pinQueryOptions } from "./pins";
import { type PinEditFields, patchPin } from "./updatePin";

export type SavedPinChanges = PinEditFields &
	({ point: null } | { point: MovePin; editFields: boolean });

function movePin(projectId: string, pinId: string, point: MovePin) {
	return apiFetch(`/projects/${projectId}/pins/${pinId}/move`, pinSchema, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(point),
	});
}

async function updateSavedPin(
	projectId: string,
	changes: SavedPinChanges,
): Promise<Pin> {
	if (!changes.point) return patchPin(projectId, changes);
	if (changes.editFields) await patchPin(projectId, changes);
	return movePin(projectId, changes.pinId, changes.point);
}

export function useUpdateSavedPinMutation(projectId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationKey: savePinKey(projectId),
		meta: { sessionDraft: "update-pin" },
		networkMode: "always",
		mutationFn: (changes: SavedPinChanges) =>
			updateSavedPin(projectId, changes),
		onSuccess: (pin) => {
			queryClient.setQueryData(
				pinQueryOptions(projectId, pin.id).queryKey,
				pin,
			);
			return Promise.all([
				queryClient.invalidateQueries({ queryKey: ["pins", projectId] }),
				queryClient.invalidateQueries({
					queryKey: contractorsQueryOptions(projectId).queryKey,
				}),
			]);
		},
		onError: (error) => refreshRefusedChoices(queryClient, projectId, error),
	});
}
