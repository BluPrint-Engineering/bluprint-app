import type { PageArea } from "../../pdf/pageArea";

export const START_CROP: PageArea = { x: 0.1, y: 0.1, width: 0.8, height: 0.8 };
export const MIN_CROP_SIDE = 0.08;

export const CORNERS = [
	"top-left",
	"top-right",
	"bottom-right",
	"bottom-left",
] as const;
export type Corner = (typeof CORNERS)[number];

function clamp(value: number, low: number, high: number): number {
	return Math.min(high, Math.max(low, value));
}

export function dragCorner(
	start: PageArea,
	corner: Corner,
	dx: number,
	dy: number,
): PageArea {
	const right = start.x + start.width;
	const bottom = start.y + start.height;
	const movesLeft = corner === "top-left" || corner === "bottom-left";
	const movesTop = corner === "top-left" || corner === "top-right";
	const left = movesLeft
		? clamp(start.x + dx, 0, right - MIN_CROP_SIDE)
		: start.x;
	const newRight = movesLeft
		? right
		: clamp(right + dx, start.x + MIN_CROP_SIDE, 1);
	const top = movesTop
		? clamp(start.y + dy, 0, bottom - MIN_CROP_SIDE)
		: start.y;
	const newBottom = movesTop
		? bottom
		: clamp(bottom + dy, start.y + MIN_CROP_SIDE, 1);
	return { x: left, y: top, width: newRight - left, height: newBottom - top };
}
