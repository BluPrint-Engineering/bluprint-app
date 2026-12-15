import { test as base } from "@playwright/test";

const ALL_CHAPTERS = [
	"structure.towers",
	"structure.areas",
	"structure.types",
	"structure.disciplines",
	"structure.preview",
];

export { expect } from "@playwright/test";

export const test = base.extend({
	context: async ({ context }, use) => {
		await context.route("**/api/me/tutorial", (route) =>
			route.fulfill({ json: { seen: ALL_CHAPTERS } }),
		);
		await use(context);
	},
});
