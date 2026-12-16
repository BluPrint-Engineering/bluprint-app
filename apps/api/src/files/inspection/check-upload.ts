import { type FileContentType, MAX_FILE_BYTES } from "@bluprint/shared";
import { readImageHeader } from "./image-header";

export const HEADER_BYTES = 256 * 1024;

export type UploadVerdict =
	| { ok: true; size: number; width: number; height: number }
	| { ok: false; detail: string };

export function checkUpload(
	size: number,
	firstBytes: Uint8Array,
	declared: FileContentType,
): UploadVerdict {
	if (size < 1 || size > MAX_FILE_BYTES) {
		return {
			ok: false,
			detail: `The file has ${size} bytes; a file has 1 to ${MAX_FILE_BYTES}.`,
		};
	}

	const image = readImageHeader(firstBytes);
	if (!image) {
		return {
			ok: false,
			detail: "The file is not a PNG or JPEG image whose size can be read.",
		};
	}
	if (image.contentType !== declared) {
		return {
			ok: false,
			detail: `The file is ${image.contentType}, not the ${declared} it was sent as.`,
		};
	}

	return { ok: true, size, width: image.width, height: image.height };
}
