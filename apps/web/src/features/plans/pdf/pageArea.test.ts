import { describe, expect, it } from "vitest";
import { areaScale, pixelArea, WHOLE_PAGE } from "./pageArea";

const A4_PORTRAIT_PT = { width: 595.28, height: 841.89 };

describe("pixelArea", () => {
	it("rounds both edges so neighbouring crops leave no gap (#481)", () => {
		const size = { width: 1000, height: 1000 };
		const first = pixelArea(
			{ x: 0.1004, y: 0, width: 0.2004, height: 1 },
			size,
		);
		const next = pixelArea({ x: 0.3008, y: 0, width: 0.2, height: 1 }, size);
		expect(first.left + first.width).toBe(next.left);
	});

	it("keeps the whole page at its own size (#481)", () => {
		expect(pixelArea(WHOLE_PAGE, { width: 2896, height: 4096 })).toEqual({
			left: 0,
			top: 0,
			width: 2896,
			height: 4096,
		});
	});

	it("never returns an empty side (#481)", () => {
		const sliver = { x: 0.5, y: 0.5, width: 0.0001, height: 0.0001 };
		const { width, height } = pixelArea(sliver, { width: 100, height: 100 });
		expect([width, height]).toEqual([1, 1]);
	});
});

describe("areaScale", () => {
	it("draws the whole A4 page with 4096 px on its long side (#481)", () => {
		const scale = areaScale(WHOLE_PAGE, A4_PORTRAIT_PT, 4096);
		expect(A4_PORTRAIT_PT.height * scale).toBeCloseTo(4096, 6);
	});

	it("draws a crop with 4096 px on the crop's own long side (#481)", () => {
		const area = { x: 0.1, y: 0.1, width: 0.8, height: 0.4 };
		const scale = areaScale(area, A4_PORTRAIT_PT, 4096);
		const cropWidth = A4_PORTRAIT_PT.width * area.width * scale;
		const cropHeight = A4_PORTRAIT_PT.height * area.height * scale;
		expect(cropWidth).toBeCloseTo(4096, 6);
		expect(cropHeight).toBeCloseTo((841.89 * 0.4 * 4096) / (595.28 * 0.8), 6);
	});
});
