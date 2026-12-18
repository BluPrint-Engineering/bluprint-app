import { describe, expect, it } from "vitest";
import { dragCorner, MIN_CROP_SIDE, START_CROP } from "./cropCorners";

describe("START_CROP", () => {
	it("starts 10% in from every edge (#481)", () => {
		expect(START_CROP).toEqual({ x: 0.1, y: 0.1, width: 0.8, height: 0.8 });
	});
});

describe("dragCorner", () => {
	it("moves only the dragged corner (#481)", () => {
		const area = dragCorner(START_CROP, "top-left", 0.05, 0.02);
		expect(area.x).toBeCloseTo(0.15, 10);
		expect(area.y).toBeCloseTo(0.12, 10);
		expect(area.x + area.width).toBeCloseTo(0.9, 10);
		expect(area.y + area.height).toBeCloseTo(0.9, 10);
	});

	it("stops at the page edges (#481)", () => {
		const top = dragCorner(START_CROP, "top-left", -1, -1);
		expect([top.x, top.y]).toEqual([0, 0]);
		const bottom = dragCorner(START_CROP, "bottom-right", 1, 1);
		expect([bottom.x + bottom.width, bottom.y + bottom.height]).toEqual([1, 1]);
	});

	it("keeps a minimum side when a corner is dragged across the opposite one (#481)", () => {
		const area = dragCorner(START_CROP, "bottom-right", -1, -1);
		expect(area.x).toBe(0.1);
		expect(area.y).toBe(0.1);
		expect(area.width).toBeCloseTo(MIN_CROP_SIDE, 10);
		expect(area.height).toBeCloseTo(MIN_CROP_SIDE, 10);
		const other = dragCorner(START_CROP, "top-left", 1, 1);
		expect(other.x + other.width).toBeCloseTo(0.9, 10);
		expect(other.width).toBeCloseTo(MIN_CROP_SIDE, 10);
	});

	it("moves the top-right and bottom-left corners on their own sides (#481)", () => {
		const topRight = dragCorner(START_CROP, "top-right", 0.05, 0.05);
		expect(topRight.x).toBe(0.1);
		expect(topRight.x + topRight.width).toBeCloseTo(0.95, 10);
		expect(topRight.y).toBeCloseTo(0.15, 10);
		const bottomLeft = dragCorner(START_CROP, "bottom-left", -0.05, -0.05);
		expect(bottomLeft.x).toBeCloseTo(0.05, 10);
		expect(bottomLeft.y + bottomLeft.height).toBeCloseTo(0.85, 10);
	});
});
