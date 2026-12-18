import { PROFILE_PHOTO_SIDE } from "@bluprint/shared";
import {
	fitWithin,
	ImageUnreadableError,
	JPEG_QUALITY,
	PHOTO_MAX_SIDE,
} from "@/features/files/reduceImage";
import type { Crop } from "./cropGeometry";

export interface OpenedPhoto {
	source: HTMLCanvasElement;
	preview: string;
}

function drawOn(width: number, height: number) {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) throw new ImageUnreadableError();
	context.imageSmoothingQuality = "high";
	return { canvas, context };
}

// iOS Safari leaves a canvas over 16.7 million pixels blank, and a 24 MP phone photo is past it.
export async function openProfilePhoto(file: Blob): Promise<OpenedPhoto> {
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	} catch {
		throw new ImageUnreadableError();
	}
	try {
		const size = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
		const { canvas, context } = drawOn(size.width, size.height);
		context.drawImage(bitmap, 0, 0, size.width, size.height);
		return {
			source: canvas,
			preview: canvas.toDataURL("image/jpeg", JPEG_QUALITY),
		};
	} finally {
		bitmap.close();
	}
}

export function reduceProfilePhoto(source: CanvasImageSource, crop: Crop) {
	const { canvas, context } = drawOn(PROFILE_PHOTO_SIDE, PROFILE_PHOTO_SIDE);
	context.drawImage(
		source,
		crop.x,
		crop.y,
		crop.size,
		crop.size,
		0,
		0,
		PROFILE_PHOTO_SIDE,
		PROFILE_PHOTO_SIDE,
	);
	return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

export function photoFile(dataUrl: string): Blob {
	const [header = "", base64 = ""] = dataUrl.split(",", 2);
	const type = /^data:([^;,]+)/.exec(header)?.[1] ?? "";
	const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
	return new Blob([bytes], { type });
}
