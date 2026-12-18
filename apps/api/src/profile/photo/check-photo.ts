import { PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_SIDE } from "@bluprint/shared";
import { readImageHeader } from "../../files/inspection/image-header";

export function checkPhotoSize(size: number): string | null {
	return size < 1 || size > PROFILE_PHOTO_MAX_BYTES
		? `The photo has ${size} bytes; a photo has 1 to ${PROFILE_PHOTO_MAX_BYTES}.`
		: null;
}

export function checkPhotoImage(firstBytes: Uint8Array): string | null {
	const image = readImageHeader(firstBytes);
	if (image?.contentType !== "image/jpeg") {
		return "The photo is not a JPEG image whose size can be read.";
	}
	if (image.width !== image.height) {
		return `The photo is ${image.width} x ${image.height} px; it must be square.`;
	}
	if (image.width > PROFILE_PHOTO_SIDE) {
		return `The photo is ${image.width} px a side; the most is ${PROFILE_PHOTO_SIDE}.`;
	}

	return null;
}
