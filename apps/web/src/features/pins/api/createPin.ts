import {
	type CreatePin,
	DISCIPLINE_NOT_APPLIED,
	DISCIPLINE_NOT_FOUND,
	PIN_CONTRACTOR_INVALID,
	PIN_DISCIPLINE_REQUIRED,
	PIN_ROOM_INVALID,
	PIN_ROOM_REQUIRED,
	type Pin,
	pinSchema,
} from "@bluprint/shared";
import {
	type QueryClient,
	useIsMutating,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { contractorsQueryOptions } from "@/features/contractors/api";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { ApiError, apiFetch } from "@/lib/api";
import type { PinPhoto } from "../PhotoField/PhotoField";
import { uploadPhoto } from "./photoUploads";

export type PinSubmission = Omit<CreatePin, "photos"> & {
	photos: PinPhoto[];
};

async function createPin(
	projectId: string,
	{ photos, ...pin }: PinSubmission,
): Promise<Pin> {
	for (const photo of photos) await uploadPhoto(projectId, photo);
	const body: CreatePin = {
		...pin,
		photos: photos.map(({ id, fileId, thumbnailId }) => ({
			id,
			fileId,
			thumbnailId,
		})),
	};
	return apiFetch(`/projects/${projectId}/pins`, pinSchema, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

const LOCATION_REFUSALS: readonly string[] = [
	PIN_ROOM_REQUIRED,
	PIN_ROOM_INVALID,
	PIN_DISCIPLINE_REQUIRED,
	DISCIPLINE_NOT_FOUND,
	DISCIPLINE_NOT_APPLIED,
];

export const savePinKey = (projectId: string) => ["save-pin", projectId];

export function useIsSavingPin(projectId: string): boolean {
	return useIsMutating({ mutationKey: savePinKey(projectId) }) > 0;
}

export function refreshRefusedChoices(
	queryClient: QueryClient,
	projectId: string,
	error: Error,
): Promise<void> | undefined {
	const refresh = (queryKey: readonly unknown[]) =>
		queryClient.invalidateQueries({ queryKey });
	if (isProjectDelivered(error)) {
		return refresh(projectQueryOptions(projectId).queryKey);
	}
	const code = error instanceof ApiError ? error.problem?.code : undefined;
	if (code && LOCATION_REFUSALS.includes(code)) {
		return refresh(["structure", projectId, "location"]);
	}
	if (code === PIN_CONTRACTOR_INVALID) {
		return refresh(contractorsQueryOptions(projectId).queryKey);
	}
}

export function useCreatePinMutation(projectId: string) {
	const queryClient = useQueryClient();
	const refresh = (queryKey: readonly unknown[]) =>
		queryClient.invalidateQueries({ queryKey });
	return useMutation({
		mutationKey: savePinKey(projectId),
		meta: { sessionDraft: "create-pin" },
		// TanStack Query pauses an offline mutation by default; failing it lets the form warn and keep the photos
		networkMode: "always",
		mutationFn: (submission: PinSubmission) => createPin(projectId, submission),
		onSuccess: () =>
			Promise.all([
				refresh(["pins", projectId]),
				refresh(["plans", projectId]),
				refresh(contractorsQueryOptions(projectId).queryKey),
			]),
		onError: (error) => refreshRefusedChoices(queryClient, projectId, error),
	});
}
