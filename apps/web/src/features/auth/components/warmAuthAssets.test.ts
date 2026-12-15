import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setViewport } from "@/test/viewport";

const loaded: string[] = [];

class FakeImage {
	set src(url: string) {
		loaded.push(url);
	}
	decode() {
		return Promise.resolve();
	}
}

function stubImageSupport(avif: boolean) {
	vi.stubGlobal("CSS", { supports: () => avif });
}

describe("theme assets warm-up", () => {
	beforeEach(() => {
		loaded.length = 0;
		vi.resetModules();
		vi.stubGlobal("Image", FakeImage);
		stubImageSupport(true);
	});
	afterEach(() => {
		vi.unstubAllGlobals();
		document.documentElement.classList.remove("dark");
	});

	test("a light screen on desktop fetches the dark art, once", async () => {
		const { warmOtherTheme } = await import("./warmAuthAssets");
		warmOtherTheme(false);
		warmOtherTheme(false);
		expect(loaded).toEqual(["/brand/login-art-dark.avif"]);
	});

	test("a dark screen on desktop fetches the light art", async () => {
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

	test("the current dark theme on desktop fetches its art and the lockup", async () => {
		document.documentElement.classList.add("dark");
		const { warmCurrentTheme } = await import("./warmAuthAssets");
		warmCurrentTheme();
		expect(loaded).toEqual([
			"/brand/login-art-dark.avif",
			"/brand/logo-lockup-white.svg",
		]);
	});

	test("the current theme on a phone fetches the badge mark and wordmark, not the art", async () => {
		setViewport("phone");
		const { warmCurrentTheme } = await import("./warmAuthAssets");
		warmCurrentTheme();
		expect(loaded).toEqual([
			"/brand/logo-mark.svg",
			"/brand/wordmark-white.svg",
		]);
	});

	test("a browser without typed image-set fetches the WebP the stylesheet paints", async () => {
		stubImageSupport(false);
		const { warmOtherTheme } = await import("./warmAuthAssets");
		warmOtherTheme(false);
		expect(loaded).toEqual(["/brand/login-art-dark.webp"]);
	});
});
