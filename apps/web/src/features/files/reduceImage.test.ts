import { describe, expect, it } from "vitest";
import { fitWithin } from "./reduceImage";

describe("fitWithin", () => {
	it("scales a 12 MP landscape photo so the long side is 2048", () => {
		expect(fitWithin(4032, 3024, 2048)).toEqual({ width: 2048, height: 1536 });
	});

	it("scales a 12 MP portrait photo so the long side is 2048", () => {
		expect(fitWithin(3024, 4032, 2048)).toEqual({ width: 1536, height: 2048 });
	});

	it("scales the thumbnail to 480 on the long side", () => {
		expect(fitWithin(4032, 3024, 480)).toEqual({ width: 480, height: 360 });
		expect(fitWithin(3024, 4032, 480)).toEqual({ width: 360, height: 480 });
	});

	it("never enlarges an image already within the limit", () => {
		expect(fitWithin(1200, 800, 2048)).toEqual({ width: 1200, height: 800 });
	});

	it("keeps a one-pixel side on a very thin image", () => {
		expect(fitWithin(10000, 2, 2048)).toEqual({ width: 2048, height: 1 });
	});
});
