import { uploadImage } from "@/features/files/uploadImage";
import type { PinPhoto } from "../PhotoField/PhotoField";

const sent = new Map<string, Promise<void>>();

async function sendPhotoThenThumbnail(
	projectId: string,
	photo: PinPhoto,
): Promise<void> {
	if (!photo.image) return;
	await uploadImage({
		projectId,
		purpose: "pin_photo",
		image: photo.image.photo,
		fileId: photo.fileId,
	});
	await uploadImage({
		projectId,
		purpose: "thumbnail",
		image: photo.image.thumbnail,
		fileId: photo.thumbnailId,
	});
}

export function uploadPhoto(projectId: string, photo: PinPhoto): Promise<void> {
	const known = sent.get(photo.id);
	if (known) return known;
	const upload = sendPhotoThenThumbnail(projectId, photo);
	sent.set(photo.id, upload);
	upload.catch(() => sent.delete(photo.id));
	return upload;
}

export function startUploads(projectId: string, photos: readonly PinPhoto[]) {
	for (const photo of photos) {
		uploadPhoto(projectId, photo).catch(() => undefined);
	}
}
