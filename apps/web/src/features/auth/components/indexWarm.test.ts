import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { setViewport } from "@/test/viewport";

// Intent: BLA-260 found the art is requested only when the sign-in screen mounts, about 1 s after
// navigation; index.html must start it while the bundle downloads.
const html = readFileSync(
	resolve(import.meta.dirname, "../../../../index.html"),
	"utf8",
);
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
	.map((match) => match[1] ?? "")
	.find((body) => body.includes("__authAssets"));

function run(path: string, dark: boolean) {
	const requested: string[] = [];
	vi.stubGlobal(
		"Image",
		class {
			set src(url: string) {
				requested.push(url);
			}
			decode() {
				return Promise.resolve();
			}
		},
	);
	window.history.pushState({}, "", path);
	document.documentElement.classList.toggle("dark", dark);
	new Function(script ?? "throw new Error('script missing')")();
	return requested;
}

afterEach(() => {
	vi.unstubAllGlobals();
	document.documentElement.classList.remove("dark");
	window.history.pushState({}, "", "/");
});

describe("index.html art warm-up", () => {
	test("desktop light login requests the light art and the lockup", () => {
		expect(run("/login", false)).toEqual([
			"/brand/login-art-light.avif",
			"/brand/logo-lockup-white.svg",
		]);
	});

	test("desktop dark signup requests the dark art", () => {
		expect(run("/signup", true)[0]).toBe("/brand/login-art-dark.avif");
	});

	test("a phone never requests the hidden art", () => {
		setViewport("phone");
		expect(run("/", true)).toEqual([
			"/brand/logo-mark-white.svg",
			"/brand/wordmark-white.svg",
		]);
	});

	test("a signed-in route requests nothing", () => {
		expect(run("/projects", false)).toEqual([]);
	});
});
