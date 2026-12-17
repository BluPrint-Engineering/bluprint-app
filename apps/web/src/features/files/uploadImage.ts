import { type FilePurpose, fileContentTypeSchema } from "@bluprint/shared";
import { ApiError } from "@/lib/api";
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

export class ImageUploadApiError extends ApiError {
	constructor(
		readonly fileId: string,
		error: ApiError,
	) {
		super(error.status, error.problem);
		this.name = "ImageUploadApiError";
	}
}

export type ImageUploadFailure = ImageUploadError | ImageUploadApiError;

export function isImageUploadFailure(
	error: unknown,
): error is ImageUploadFailure {
	return (
		error instanceof ImageUploadError || error instanceof ImageUploadApiError
	);
}

export async function uploadImage({
	projectId,
	purpose,
	image,
	fileId = uuidV7(),
}: ImageUpload): Promise<string> {
	try {
		const contentType = fileContentTypeSchema.parse(image.type);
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
		throw cause instanceof ApiError
			? new ImageUploadApiError(fileId, cause)
			: new ImageUploadError(fileId, { cause });
	}
}
