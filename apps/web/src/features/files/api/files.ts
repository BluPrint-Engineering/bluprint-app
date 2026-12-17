import {
	type CreateFileUpload,
	type FileContentType,
	fileUploadSchema,
	storedFileSchema,
} from "@bluprint/shared";
import { apiFetch } from "@/lib/api";

export class StorageUploadError extends Error {
	constructor(readonly status: number) {
		super(`Storage refused the upload with status ${status}`);
		this.name = "StorageUploadError";
	}
}

export function requestFileUpload({
	projectId,
	upload,
}: {
	projectId: string;
	upload: CreateFileUpload;
}) {
	return apiFetch(`/projects/${projectId}/files`, fileUploadSchema, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(upload),
	});
}

export async function sendToStorage({
	uploadUrl,
	file,
	contentType,
}: {
	uploadUrl: string;
	file: Blob;
	contentType: FileContentType;
}): Promise<void> {
	const res = await fetch(uploadUrl, {
		method: "PUT",
		credentials: "omit",
		headers: { "content-type": contentType },
		body: file,
	});
	if (!res.ok) throw new StorageUploadError(res.status);
}

export function confirmFile({
	projectId,
	fileId,
}: {
	projectId: string;
	fileId: string;
}) {
	return apiFetch(
		`/projects/${projectId}/files/${fileId}/confirm`,
		storedFileSchema,
		{ method: "POST" },
	);
}
