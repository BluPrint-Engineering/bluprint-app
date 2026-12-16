import { type FileContentType, MAX_FILE_BYTES } from "@bluprint/shared";
import { readImageHeader } from "./image-header";

export const HEADER_BYTES = 256 * 1024;

export type ImageVerdict =
	{ ok: true; width: number; height: number } | { ok: false; detail: string };

export function checkSize(size: number): string | null {
	return size < 1 || size > MAX_FILE_BYTES
		? `The file has ${size} bytes; a file has 1 to ${MAX_FILE_BYTES}.`
		: null;
}

export function checkImage(
	firstBytes: Uint8Array,
	declared: FileContentType,
): ImageVerdict {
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

	return { ok: true, width: image.width, height: image.height };
}
