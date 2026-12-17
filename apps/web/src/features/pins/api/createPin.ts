import { type CreatePin, type Pin, pinSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { contractorsQueryOptions } from "@/features/contractors/api";
import type { ReducedImage } from "@/features/files/reduceImage";
import { uploadImage } from "@/features/files/uploadImage";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { apiFetch } from "@/lib/api";

export type PinPhotoUpload = ReducedImage & {
	id: string;
	fileId: string;
	thumbnailId: string;
};

export type PinSubmission = Omit<CreatePin, "photos"> & {
	photos: PinPhotoUpload[];
};

async function createPin(
	projectId: string,
	{ photos, ...pin }: PinSubmission,
): Promise<Pin> {
	for (const photo of photos) {
		await uploadImage({
			projectId,
			purpose: "pin_photo",
			image: photo.photo,
			fileId: photo.fileId,
		});
		await uploadImage({
			projectId,
			purpose: "thumbnail",
			image: photo.thumbnail,
			fileId: photo.thumbnailId,
		});
	}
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

export function useCreatePinMutation(projectId: string) {
	const queryClient = useQueryClient();
	const refresh = (queryKey: readonly unknown[]) =>
		queryClient.invalidateQueries({ queryKey });
	return useMutation({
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
		onError: (error) => {
			if (isProjectDelivered(error)) {
				return refresh(projectQueryOptions(projectId).queryKey);
			}
		},
	});
}
