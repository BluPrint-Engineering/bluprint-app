import { expect, type Page, test } from "@playwright/test";
import { boxOf, createUnit } from "../upload-plan";

test.use({ storageState: { cookies: [], origins: [] } });

async function holdRequest(page: Page, url: string) {
	let release = () => {};
	const released = new Promise<void>((resolve) => {
		release = resolve;
	});
	await page.route(url, async (route) => {
		await released;
		await route.continue();
	});
	return release;
}

async function pressDown(
	page: Page,
	input: "mouse" | "touch",
	point: { x: number; y: number },
) {
	if (input === "mouse") {
		await page.mouse.move(point.x, point.y);
		await page.mouse.down();
		return () => page.mouse.up();
	}
	const cdp = await page.context().newCDPSession(page);
	await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
	await cdp.send("Input.dispatchTouchEvent", {
		type: "touchStart",
		touchPoints: [point],
	});
	return () =>
		cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

for (const input of ["mouse", "touch"] as const) {
	test(`goes back to the unit when a ${input} press on the right edge of its loading name ends after the name lands (#479)`, async ({
		page,
		browserName,
	}) => {
		test.skip(
			input === "touch" && browserName !== "chromium",
			"Playwright can hold a touch down only through Chromium's CDP",
		);
		const { projectId, unit } = await createUnit(page);
		const releaseLocation = await holdRequest(
			page,
			`**/api/projects/${projectId}/locations/${unit}`,
		);

		await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);

		const loading = await boxOf(
			page.getByRole("link").locator("[data-slot=skeleton]"),
		);
		const lift = await pressDown(page, input, {
			x: loading.x + loading.width - 2,
			y: loading.y + loading.height / 2,
		});
		releaseLocation();
		await expect(page.getByRole("link", { name: "101" })).toBeVisible();
		await lift();

		await expect(page).toHaveURL(`/projects/${projectId}/locations/${unit}`);
	});
}
