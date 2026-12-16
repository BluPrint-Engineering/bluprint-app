export type PageArea = {
	x: number;
	y: number;
	width: number;
	height: number;
};

export const WHOLE_PAGE: PageArea = { x: 0, y: 0, width: 1, height: 1 };

export type PixelArea = {
	left: number;
	top: number;
	width: number;
	height: number;
};

export type Size = { width: number; height: number };

export function pixelArea(area: PageArea, size: Size): PixelArea {
	const left = Math.round(area.x * size.width);
	const top = Math.round(area.y * size.height);
	const right = Math.round((area.x + area.width) * size.width);
	const bottom = Math.round((area.y + area.height) * size.height);
	return {
		left,
		top,
		width: Math.max(1, right - left),
		height: Math.max(1, bottom - top),
	};
}

export function areaScale(
	area: PageArea,
	page: Size,
	longSide: number,
): number {
	return (
		longSide / Math.max(area.width * page.width, area.height * page.height)
	);
}
