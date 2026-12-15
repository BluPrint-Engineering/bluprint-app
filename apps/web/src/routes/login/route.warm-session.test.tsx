import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const requested: string[] = [];

type RenderApp = typeof import("@/test/renderApp");
let app: RenderApp;

describe("/login route art warm-up with a session", () => {
	beforeEach(async () => {
		requested.length = 0;
		vi.resetModules();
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
		app = await import("@/test/renderApp");
	});
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("fetches no art for a visitor who already has a session", async () => {
		app.stubApi(app.signedIn);

		app.renderAt("/login");

		await screen.findByText("Obras");
		expect(requested).toEqual([]);
	});
});
