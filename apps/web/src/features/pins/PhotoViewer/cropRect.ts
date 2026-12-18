import type { CropRect } from "@/features/files/editImage";

export const MIN_CROP = 0.1;
export const START_CROP: CropRect = { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };

export type Corner = "nw" | "ne" | "sw" | "se";

const clamp = (value: number, low: number, high: number) =>
	Math.min(Math.max(value, low), high);

export function moveRect(rect: CropRect, dx: number, dy: number): CropRect {
	return {
		...rect,
		x: clamp(rect.x + dx, 0, 1 - rect.width),
		y: clamp(rect.y + dy, 0, 1 - rect.height),
	};
}

/** Drags one corner by `dx`, `dy`; the opposite corner stays put and the side never drops under MIN_CROP. */
export function dragCorner(
	rect: CropRect,
	corner: Corner,
	dx: number,
	dy: number,
): CropRect {
	const left = corner === "nw" || corner === "sw";
	const top = corner === "nw" || corner === "ne";
	const right = rect.x + rect.width;
	const bottom = rect.y + rect.height;
	const x = left ? clamp(rect.x + dx, 0, right - MIN_CROP) : rect.x;
	const y = top ? clamp(rect.y + dy, 0, bottom - MIN_CROP) : rect.y;
	const edgeX = left ? right : clamp(right + dx, rect.x + MIN_CROP, 1);
	const edgeY = top ? bottom : clamp(bottom + dy, rect.y + MIN_CROP, 1);
	return { x, y, width: edgeX - x, height: edgeY - y };
}
