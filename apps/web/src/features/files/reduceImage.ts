export const PHOTO_MAX_SIDE = 2048;
export const THUMBNAIL_MAX_SIDE = 480;
export const JPEG_QUALITY = 0.8;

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

// iOS Safari keeps a canvas's pixels until collected; a zero size frees them now.
export function releaseCanvas(canvas: HTMLCanvasElement) {
	canvas.width = 0;
	canvas.height = 0;
}

function toJpeg(
	source: CanvasImageSource,
	size: { width: number; height: number },
): Promise<Blob> {
	const canvas = document.createElement("canvas");
	canvas.width = size.width;
	canvas.height = size.height;
	const context = canvas.getContext("2d");
	if (!context) {
		releaseCanvas(canvas);
		return Promise.reject(new ImageUnreadableError());
	}
	context.imageSmoothingQuality = "high";
	context.drawImage(source, 0, 0, size.width, size.height);
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) => {
				releaseCanvas(canvas);
				if (blob) resolve(blob);
				else reject(new ImageUnreadableError());
			},
			"image/jpeg",
			JPEG_QUALITY,
		);
	});
}

export async function reduceSource(
	source: CanvasImageSource,
	width: number,
	height: number,
): Promise<ReducedImage> {
	const size = fitWithin(width, height, PHOTO_MAX_SIDE);
	const photo = await toJpeg(source, size);
	const thumbnail = await toJpeg(
		source,
		fitWithin(width, height, THUMBNAIL_MAX_SIDE),
	);
	return { photo, thumbnail, ...size };
}

// Redrawing on a canvas drops EXIF (GPS, date); `from-image` applies the EXIF rotation first.
export async function openBitmap(file: Blob): Promise<ImageBitmap> {
	try {
		return await createImageBitmap(file, { imageOrientation: "from-image" });
	} catch {
		throw new ImageUnreadableError();
	}
}

export async function reduceImage(file: Blob): Promise<ReducedImage> {
	const bitmap = await openBitmap(file);
	try {
		return await reduceSource(bitmap, bitmap.width, bitmap.height);
	} finally {
		bitmap.close();
	}
}
