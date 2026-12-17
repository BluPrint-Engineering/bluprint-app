import type { Locator } from "@playwright/test";

export async function tipOffset(
	drawing: Locator,
	marker: Locator,
	x: number,
	y: number,
) {
	const [plan, pin] = await Promise.all([
		drawing.boundingBox(),
		marker.boundingBox(),
	]);
	if (!plan || !pin) throw new Error("The plan or the pin is not on screen");
	return Math.hypot(
		pin.x + pin.width / 2 - (plan.x + x * plan.width),
		pin.y + pin.height - (plan.y + y * plan.height),
	);
}
