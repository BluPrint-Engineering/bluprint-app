export const PHOTO_MAX_SIDE = 2048;
export const THUMBNAIL_MAX_SIDE = 480;
const JPEG_QUALITY = 0.8;

export type ReducedImage = {
	photo: Blob;
	thumbnail: Blob;
	width: number;
	height: number;
};

export class ImageUnreadableError extends Error {
	constructor() {
		super("The browser could not open this image");
		this.name = "ImageUnreadableError";
	}
}

export function fitWithin(
	width: number,
	height: number,
	maxSide: number,
): { width: number; height: number } {
	const longest = Math.max(width, height);
	if (longest <= maxSide) return { width, height };
	const scale = maxSide / longest;
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale)),
	};
}

function toJpeg(
	source: CanvasImageSource,
	size: { width: number; height: number },
): Promise<Blob> {
	const canvas = document.createElement("canvas");
	canvas.width = size.width;
	canvas.height = size.height;
	const context = canvas.getContext("2d");
	if (!context) return Promise.reject(new ImageUnreadableError());
	context.imageSmoothingQuality = "high";
	context.drawImage(source, 0, 0, size.width, size.height);
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => (blob ? resolve(blob) : reject(new ImageUnreadableError())),
			"image/jpeg",
			JPEG_QUALITY,
		);
	});
}

// Redrawing on a canvas drops EXIF (GPS, date); `from-image` applies the EXIF rotation first.
export async function reduceImage(file: Blob): Promise<ReducedImage> {
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
	} catch {
		throw new ImageUnreadableError();
	}
	try {
		const size = fitWithin(bitmap.width, bitmap.height, PHOTO_MAX_SIDE);
		const photo = await toJpeg(bitmap, size);
		const thumbnail = await toJpeg(
			bitmap,
			fitWithin(bitmap.width, bitmap.height, THUMBNAIL_MAX_SIDE),
		);
		return { photo, thumbnail, ...size };
	} finally {
		bitmap.close();
	}
}
