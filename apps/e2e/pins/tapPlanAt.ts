import { expect, type Page, test } from "@playwright/test";

export async function tapPlanAt(
	page: Page,
	plan: string,
	fraction: { x: number; y: number },
) {
	const drawing = page.getByRole("img", { name: `Planta: ${plan}` });
	await expect(drawing).toHaveJSProperty("complete", true);
	await drawing.scrollIntoViewIfNeeded();
	const box = await drawing.boundingBox();
	if (!box) throw new Error("The plan is not on screen");
	const tapped = {
		x: Math.round(box.x + fraction.x * box.width),
		y: Math.round(box.y + fraction.y * box.height),
	};
	if (test.info().project.use.hasTouch) {
		await page.touchscreen.tap(tapped.x, tapped.y);
	} else {
		await page.mouse.click(tapped.x, tapped.y);
	}
	return {
		x: (tapped.x - box.x) / box.width,
		y: (tapped.y - box.y) / box.height,
	};
}
