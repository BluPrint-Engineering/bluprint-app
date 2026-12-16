import {
	type PageArea,
	type PixelArea,
	pixelArea,
	type Size,
} from "../../pdf/pageArea";
import type { RenderedPage } from "../../pdf/pdfFile";

// iOS Safari draws nothing on a canvas above 4096 × 4096 pixels of area.
export const MAX_CANVAS_PIXELS = 4096 * 4096;

export type ImageCrop = { source: PixelArea; width: number; height: number };

export function imageCrop(area: PageArea, natural: Size): ImageCrop {
	const source = pixelArea(area, natural);
	const shrink = Math.min(
		1,
		Math.sqrt(MAX_CANVAS_PIXELS / (source.width * source.height)),
	);
	return {
		source,
		width: Math.max(1, Math.floor(source.width * shrink)),
		height: Math.max(1, Math.floor(source.height * shrink)),
	};
}

function encodedLike(file: File): "image/png" | "image/jpeg" {
	return file.type === "image/png" || /\.png$/i.test(file.name)
		? "image/png"
		: "image/jpeg";
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
	return new Promise((resolve, reject) => {
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("The canvas gave no image")),
			type,
		);
	});
}

export async function cropImage(
	file: File,
	url: string,
	area: PageArea,
	signal: AbortSignal,
): Promise<RenderedPage> {
	const image = new Image();
	image.src = url;
	await image.decode();
	signal.throwIfAborted();
	const crop = imageCrop(area, {
		width: image.naturalWidth,
		height: image.naturalHeight,
	});
	const canvas = document.createElement("canvas");
	canvas.width = crop.width;
	canvas.height = crop.height;
	try {
		const context = canvas.getContext("2d");
		if (!context) throw new Error("The canvas gave no 2D context");
		const { source } = crop;
		context.drawImage(
			image,
			source.left,
			source.top,
			source.width,
			source.height,
			0,
			0,
			crop.width,
			crop.height,
		);
		const blob = await toBlob(canvas, encodedLike(file));
		return { blob, width: crop.width, height: crop.height };
	} finally {
		// iOS Safari keeps a canvas's pixels until collected; a zero size frees them now.
		canvas.width = 0;
		canvas.height = 0;
	}
}
