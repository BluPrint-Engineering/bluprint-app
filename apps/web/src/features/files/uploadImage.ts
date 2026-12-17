import { type FilePurpose, fileContentTypeSchema } from "@bluprint/shared";
import { uuidV7 } from "@/lib/uuidV7";
import { confirmFile, requestFileUpload, sendToStorage } from "./api/files";

export type ImageUpload = {
	projectId: string;
	purpose: FilePurpose;
	image: Blob;
	fileId?: string;
};

export class ImageUploadError extends Error {
	constructor(
		readonly fileId: string,
		options: { cause: unknown },
	) {
		super("The image could not be uploaded", options);
		this.name = "ImageUploadError";
	}
}

export async function uploadImage({
	projectId,
	purpose,
	image,
	fileId = uuidV7(),
}: ImageUpload): Promise<string> {
	const contentType = fileContentTypeSchema.parse(image.type);
	try {
		const { uploadUrl } = await requestFileUpload({
			projectId,
			upload: { id: fileId, purpose, contentType, size: image.size },
		});
		if (uploadUrl) {
			await sendToStorage({ uploadUrl, file: image, contentType });
		}
		await confirmFile({ projectId, fileId });
		return fileId;
	} catch (cause) {
		throw new ImageUploadError(fileId, { cause });
	}
}
