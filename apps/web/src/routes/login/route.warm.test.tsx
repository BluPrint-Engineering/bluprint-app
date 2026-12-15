import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const requested: string[] = [];

type RenderApp = typeof import("@/test/renderApp");
let app: RenderApp;

describe("/login route art warm-up", () => {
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

	test("starts fetching the screen's art once the session check finds no session", async () => {
		app.stubApi(null);

		app.renderAt("/login");

		await screen.findByLabelText("E-mail");
		expect(requested).toContain("/brand/logo-lockup-white.svg");
	});
});
