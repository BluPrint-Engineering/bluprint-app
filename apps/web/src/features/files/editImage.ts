import {
	ImageUnreadableError,
	openBitmap,
	type ReducedImage,
	reduceSource,
	releaseCanvas,
} from "./reduceImage";

export type CropRect = { x: number; y: number; width: number; height: number };

function canvasOf(width: number, height: number) {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) {
		releaseCanvas(canvas);
		throw new ImageUnreadableError();
	}
	return { canvas, context };
}

export async function rotateImage(file: Blob): Promise<ReducedImage> {
	const bitmap = await openBitmap(file);
	let canvas: HTMLCanvasElement | undefined;
	try {
		const drawn = canvasOf(bitmap.height, bitmap.width);
		const { context } = drawn;
		canvas = drawn.canvas;
		context.translate(canvas.width, 0);
		context.rotate(Math.PI / 2);
		context.drawImage(bitmap, 0, 0);
		return await reduceSource(canvas, canvas.width, canvas.height);
	} finally {
		if (canvas) releaseCanvas(canvas);
		bitmap.close();
	}
}

export async function cropImage(
	file: Blob,
	rect: CropRect,
): Promise<ReducedImage> {
	const bitmap = await openBitmap(file);
	let canvas: HTMLCanvasElement | undefined;
	try {
		const left = Math.round(rect.x * bitmap.width);
		const top = Math.round(rect.y * bitmap.height);
		const width = Math.max(
			1,
			Math.min(bitmap.width - left, Math.round(rect.width * bitmap.width)),
		);
		const height = Math.max(
			1,
			Math.min(bitmap.height - top, Math.round(rect.height * bitmap.height)),
		);
		const drawn = canvasOf(width, height);
		canvas = drawn.canvas;
		drawn.context.drawImage(
			bitmap,
			left,
			top,
			width,
			height,
			0,
			0,
			width,
			height,
		);
		return await reduceSource(canvas, width, height);
	} finally {
		if (canvas) releaseCanvas(canvas);
		bitmap.close();
	}
}
