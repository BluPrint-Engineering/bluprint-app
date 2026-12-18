import { type Pin, pinSchema } from "@bluprint/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReducedImage } from "@/features/files/reduceImage";
import {
	isProjectDelivered,
	projectQueryOptions,
} from "@/features/projects/api";
import { apiFetch } from "@/lib/api";
import { uuidV7 } from "@/lib/uuidV7";
import type { PinPhoto } from "../PhotoField/PhotoField";
import { sendPhotoFiles, uploadPhoto } from "./photoUploads";
import { pinQueryOptions } from "./pins";

const JSON_HEADERS = { "content-type": "application/json" };

function photosUrl(projectId: string, pinId: string) {
	return `/projects/${projectId}/pins/${pinId}/photos`;
}

/** Saved files are never overwritten: a changed photo gets new file ids, which also frees the browser's cached copy of the old one. */
export function usePinPhotoMutations(projectId: string, pinId: string) {
	const queryClient = useQueryClient();
	const settle = {
		networkMode: "always" as const,
		onSuccess: (pin: Pin) => {
			queryClient.setQueryData(pinQueryOptions(projectId, pinId).queryKey, pin);
			return queryClient.invalidateQueries({
				queryKey: ["pins", projectId],
			});
		},
		onError: (error: unknown) => {
			if (isProjectDelivered(error)) {
				void queryClient.invalidateQueries({
					queryKey: projectQueryOptions(projectId).queryKey,
				});
			}
		},
	};
	const add = useMutation({
		...settle,
		mutationFn: async (photo: PinPhoto) => {
			await uploadPhoto(projectId, photo);
			return apiFetch(photosUrl(projectId, pinId), pinSchema, {
				method: "POST",
				headers: JSON_HEADERS,
				body: JSON.stringify({
					id: photo.id,
					fileId: photo.fileId,
					thumbnailId: photo.thumbnailId,
				}),
			});
		},
	});
	const replace = useMutation({
		...settle,
		mutationFn: async ({
			photoId,
			image,
		}: {
			photoId: string;
			image: ReducedImage;
		}) => {
			const next: PinPhoto = {
				id: photoId,
				fileId: uuidV7(),
				thumbnailId: uuidV7(),
				image,
			};
			await sendPhotoFiles(projectId, next);
			return apiFetch(
				`${photosUrl(projectId, pinId)}/${photoId}/replace`,
				pinSchema,
				{
					method: "POST",
					headers: JSON_HEADERS,
					body: JSON.stringify({
						fileId: next.fileId,
						thumbnailId: next.thumbnailId,
					}),
				},
			);
		},
	});
	const remove = useMutation({
		...settle,
		mutationFn: (photoId: string) =>
			apiFetch(`${photosUrl(projectId, pinId)}/${photoId}`, pinSchema, {
				method: "DELETE",
			}),
	});
	return { add, replace, remove };
}
