import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setViewport } from "@/test/viewport";

// Intent: the sign-in screen's other theme must be fetched once the screen shows, so the
// first theme switch does not leave the blue panel empty (BLA-260 measured 104 to 282 ms).
const loaded: string[] = [];

class FakeImage {
	set src(url: string) {
		loaded.push(url);
	}
	decode() {
		return Promise.resolve();
	}
}

describe("warmOtherTheme", () => {
	beforeEach(() => {
		loaded.length = 0;
		vi.resetModules();
		vi.stubGlobal("Image", FakeImage);
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("light screen on desktop fetches the dark art, once", async () => {
		const { warmOtherTheme } = await import("./warmAuthAssets");
		warmOtherTheme(false);
		warmOtherTheme(false);
		expect(loaded).toEqual(["/brand/login-art-dark.avif"]);
	});

	test("dark screen on desktop fetches the light art", async () => {
		const { warmOtherTheme } = await import("./warmAuthAssets");
		warmOtherTheme(true);
		expect(loaded).toEqual(["/brand/login-art-light.avif"]);
	});

	test("on a phone only the other theme's badge mark is fetched, never the hidden art", async () => {
		setViewport("phone");
		const { warmOtherTheme } = await import("./warmAuthAssets");
		warmOtherTheme(false);
		expect(loaded).toEqual(["/brand/logo-mark-white.svg"]);
	});
});
