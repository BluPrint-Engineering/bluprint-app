import { describe, expect, it } from "vitest";
import {
	type ImageRect,
	markerSize,
	nearestMarker,
	type PlanMarker,
	tapToFraction,
} from "./geometry";

// Issue #477: "a conta do toque para fração, com zoom e deslocamento".
describe("tapToFraction", () => {
	it("reads a tap on the unzoomed image as a fraction of it", () => {
		const rect: ImageRect = { left: 0, top: 100, width: 400, height: 300 };
		expect(tapToFraction({ clientX: 100, clientY: 175 }, rect)).toEqual({
			x: 0.25,
			y: 0.25,
		});
	});

	it("follows the image when it is zoomed 3x and panned off screen", () => {
		// 400x300 image at 3x: 1200x900, its left edge 500 px off screen.
		const rect: ImageRect = { left: -500, top: -90, width: 1200, height: 900 };
		expect(tapToFraction({ clientX: 100, clientY: 360 }, rect)).toEqual({
			x: 0.5,
			y: 0.5,
		});
	});

	it("ignores a tap outside the image", () => {
		const rect: ImageRect = { left: 0, top: 0, width: 400, height: 300 };
		expect(tapToFraction({ clientX: 401, clientY: 10 }, rect)).toBeNull();
		expect(tapToFraction({ clientX: 10, clientY: -1 }, rect)).toBeNull();
	});
});

const pin = (id: string, x: number, y: number): PlanMarker => ({
	id,
	number: 1,
	x,
	y,
	color: "#2563eb",
});

describe("nearestMarker", () => {
	const rect: ImageRect = { left: 0, top: 0, width: 1000, height: 1000 };
	// Heads at (500, 488) and (540, 488) with a 24 px marker.
	const markers = [pin("a", 0.5, 0.5), pin("b", 0.54, 0.5)];

	it("picks the pin whose head is nearest when two overlap", () => {
		const tap = { clientX: 530, clientY: 490 };
		expect(nearestMarker(markers, tap, rect, 24)?.id).toBe("b");
	});

	it("picks no pin farther than 44 px from every head", () => {
		const tap = { clientX: 500 + 45, clientY: 488 };
		expect(nearestMarker([pin("a", 0.5, 0.5)], tap, rect, 24)).toBeNull();
		const edge = { clientX: 500 + 44, clientY: 488 };
		expect(nearestMarker([pin("a", 0.5, 0.5)], edge, rect, 24)?.id).toBe("a");
	});

	it("measures from the head, half a marker above the pin's point", () => {
		const above = { clientX: 500, clientY: 500 - 12 - 44 };
		expect(nearestMarker([pin("a", 0.5, 0.5)], above, rect, 24)?.id).toBe("a");
		const below = { clientX: 500, clientY: 500 - 12 + 45 };
		expect(nearestMarker([pin("a", 0.5, 0.5)], below, rect, 24)).toBeNull();
	});
});

describe("markerSize", () => {
	it("is 24 px with the whole plan in view and grows to 32 px zoomed", () => {
		expect(markerSize(1)).toBe(24);
		expect(markerSize(2)).toBe(28);
		expect(markerSize(3)).toBe(32);
		expect(markerSize(4)).toBe(32);
	});
});
