import { describe, expect, it } from "vitest";
import type { CropRect } from "@/features/files/editImage";
import { dragCorner, MIN_CROP, moveRect, START_CROP } from "./cropRect";

function expectRect(actual: CropRect, expected: CropRect) {
	expect(actual.x).toBeCloseTo(expected.x);
	expect(actual.y).toBeCloseTo(expected.y);
	expect(actual.width).toBeCloseTo(expected.width);
	expect(actual.height).toBeCloseTo(expected.height);
}

describe("crop rectangle", () => {
	it("moves a corner and keeps the opposite one where it was", () => {
		expectRect(dragCorner(START_CROP, "se", 0.05, -0.1), {
			x: 0.1,
			y: 0.1,
			width: 0.85,
			height: 0.7,
		});
	});

	it("never drops a side under the minimum, whichever way it is dragged", () => {
		const shrunk = dragCorner(START_CROP, "nw", 5, 5);
		expect(shrunk.width).toBeCloseTo(MIN_CROP);
		expect(shrunk.height).toBeCloseTo(MIN_CROP);
		expect(shrunk.x + shrunk.width).toBeCloseTo(0.9);
	});

	it("stops a corner at the edge of the photo", () => {
		expectRect(dragCorner(START_CROP, "se", 5, 5), {
			x: 0.1,
			y: 0.1,
			width: 0.9,
			height: 0.9,
		});
		expectRect(dragCorner(START_CROP, "nw", -5, -5), {
			x: 0,
			y: 0,
			width: 0.9,
			height: 0.9,
		});
	});

	it("moves the whole rectangle without leaving the photo", () => {
		expectRect(moveRect(START_CROP, 5, -5), {
			x: 0.2,
			y: 0,
			width: 0.8,
			height: 0.8,
		});
	});
});
