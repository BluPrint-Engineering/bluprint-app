import { describe, expect, it } from "vitest";
import { imageCrop, MAX_CANVAS_PIXELS } from "./cropImage";

describe("imageCrop", () => {
	it("uses the image's own pixels for the box (#481)", () => {
		const crop = imageCrop(
			{ x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
			{ width: 1600, height: 1131 },
		);
		expect(crop.source).toEqual({
			left: 160,
			top: 113,
			width: 1280,
			height: 905,
		});
		expect([crop.width, crop.height]).toEqual([1280, 905]);
	});

	it("shrinks a crop whose area passes what an iPhone canvas draws (#481)", () => {
		const crop = imageCrop(
			{ x: 0, y: 0, width: 1, height: 1 },
			{ width: 8000, height: 6000 },
		);
		expect(crop.source.width).toBe(8000);
		expect(crop.width * crop.height).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
		expect(crop.width / crop.height).toBeCloseTo(8000 / 6000, 2);
	});
});
