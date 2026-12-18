export interface Crop {
	x: number;
	y: number;
	size: number;
}

export interface ImageSize {
	width: number;
	height: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

const clamp = (value: number, min: number, max: number) =>
	Math.min(Math.max(value, min), max);

/** At zoom 1 the square is the image's shorter side, so the hole is always covered. */
export function cropSize(image: ImageSize, zoom: number): number {
	return Math.min(image.width, image.height) / clamp(zoom, MIN_ZOOM, MAX_ZOOM);
}

export function clampCrop(image: ImageSize, crop: Crop): Crop {
	return {
		size: crop.size,
		x: clamp(crop.x, 0, image.width - crop.size),
		y: clamp(crop.y, 0, image.height - crop.size),
	};
}

/** Zooming keeps the square's centre where it was. */
export function zoomCrop(image: ImageSize, crop: Crop, zoom: number): Crop {
	const size = cropSize(image, zoom);
	const centreX = crop.x + crop.size / 2;
	const centreY = crop.y + crop.size / 2;
	return clampCrop(image, {
		size,
		x: centreX - size / 2,
		y: centreY - size / 2,
	});
}

export function centredCrop(image: ImageSize): Crop {
	const size = cropSize(image, MIN_ZOOM);
	return {
		size,
		x: (image.width - size) / 2,
		y: (image.height - size) / 2,
	};
}

/** Dragging right moves the photo right, so the square moves left over it. */
export function panCrop(
	image: ImageSize,
	crop: Crop,
	deltaX: number,
	deltaY: number,
	holePixels: number,
): Crop {
	const scale = crop.size / holePixels;
	return clampCrop(image, {
		size: crop.size,
		x: crop.x - deltaX * scale,
		y: crop.y - deltaY * scale,
	});
}

export function zoomOf(image: ImageSize, crop: Crop): number {
	return Math.min(image.width, image.height) / crop.size;
}
