import { expect, type Locator, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

async function tipOffset(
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

test("draws a pin created through the API at its point and lists it under its own plan (#489)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const plumbing = discipline("base", "Hidráulica");
	const geral = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 903",
	});
	const water = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: plumbing.id,
		name: "Hidráulica 903",
	});
	await createPin(page.request, {
		projectId,
		planId: geral.id,
		disciplineId: plumbing.id,
		title: "Registro do chuveiro pingando",
		x: 0.62,
		y: 0.3,
	});
	await createPin(page.request, {
		projectId,
		planId: water.id,
		title: "Vazamento no sifão da pia",
		x: 0.25,
		y: 0.65,
	});

	await page.goto(
		`/projects/${projectId}/locations/${unitId}?plan=${geral.id}`,
	);
	const drawing = page.getByRole("img", { name: "Planta: Planta baixa 903" });
	await expect(drawing).toHaveJSProperty("complete", true);
	const onPlan = page.getByRole("region", { name: "Planta: Planta baixa 903" });
	const marker = onPlan.getByRole("img", { name: "Pin 1", exact: true });
	await expect(marker).toBeVisible();
	await expect
		.poll(() => tipOffset(drawing, marker, 0.62, 0.3))
		.toBeLessThanOrEqual(1);
	const list = page.getByRole("list", { name: "Pins" });
	await expect(list.getByRole("listitem")).toHaveCount(1);
	await expect(list.getByRole("listitem")).toContainText(
		"Registro do chuveiro pingando",
	);
	await expect(list.getByRole("listitem")).toContainText(
		"Hidráulica · Sem empresa",
	);

	await page.getByRole("button", { name: /^Hidráulica/ }).click();
	const waterDrawing = page.getByRole("img", {
		name: "Planta: Hidráulica 903",
	});
	await expect(waterDrawing).toHaveJSProperty("complete", true);
	const waterMarker = page
		.getByRole("region", { name: "Planta: Hidráulica 903" })
		.getByRole("img", { name: "Pin 2", exact: true });
	await expect
		.poll(() => tipOffset(waterDrawing, waterMarker, 0.25, 0.65))
		.toBeLessThanOrEqual(1);
	await expect(list.getByRole("listitem")).toHaveCount(1);
	await expect(list.getByRole("listitem")).toContainText(
		"Vazamento no sifão da pia",
	);
	await expect(page.getByText("Registro do chuveiro pingando")).toBeHidden();
});
