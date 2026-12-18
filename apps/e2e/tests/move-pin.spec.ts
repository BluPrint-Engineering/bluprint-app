import { expect, type Page, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { tipOffset } from "../pins/tipOffset";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

async function tapOn(page: Page, planName: string, x: number, y: number) {
	const drawing = page.getByRole("img", { name: `Planta: ${planName}` });
	await expect(drawing).toHaveJSProperty("complete", true);
	await drawing.scrollIntoViewIfNeeded();
	const box = await drawing.boundingBox();
	if (!box) throw new Error("The plan is not on screen");
	const at = { x: box.x + x * box.width, y: box.y + y * box.height };
	if (test.info().project.use.hasTouch) {
		await page.touchscreen.tap(at.x, at.y);
	} else {
		await page.mouse.click(at.x, at.y);
	}
	return drawing;
}

test("moves a pending pin from the previous revision to the current plan and undoes it (#494)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const general = discipline("general");
	const plumbing = discipline("base", "Hidráulica");
	const old = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: general.id,
		name: "Planta baixa 903 (rev. 1)",
	});
	await createPin(page.request, {
		projectId,
		planId: old.id,
		disciplineId: plumbing.id,
		title: "Tomada solta na sala",
		x: 0.2,
		y: 0.3,
	});
	const current = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: general.id,
		name: "Planta baixa 903",
	});
	await page.goto(
		`/projects/${projectId}/locations/${unitId}?plan=${current.id}`,
	);

	await page
		.getByRole("button", { name: "Ações da planta Planta baixa 903" })
		.click();
	const item = page.getByRole("menuitem", { name: /Revisão anterior/ });
	await expect(item).toContainText("1 pendente");
	await item.click();
	const sheet = page.getByRole("dialog", { name: "Revisão anterior" });
	await expect(sheet.getByText("Tomada solta na sala")).toBeVisible();
	await sheet.getByRole("button", { name: "Mover pin 1" }).click();
	// a mouse click lands on the sheet's overlay (drawer on a phone, dialog on a computer) until its closing animation removes it
	await expect(
		page.locator('[data-slot="drawer-overlay"], [data-slot="dialog-overlay"]'),
	).toHaveCount(0);
	await expect(
		page.getByRole("heading", { name: "Mover pin 1" }),
	).toBeVisible();

	const drawing = await tapOn(page, "Planta baixa 903", 0.7, 0.55);
	const marker = page
		.getByRole("region", { name: "Planta: Planta baixa 903" })
		.getByRole("img", { name: "Pin 1", exact: true });
	await expect
		.poll(() => tipOffset(drawing, marker, 0.7, 0.55))
		.toBeLessThanOrEqual(2);
	await expect(
		page.getByText("Pin 1 movido para Planta baixa 903."),
	).toBeVisible();

	await page.getByRole("button", { name: "Desfazer" }).click();
	await expect(marker).toBeHidden();
	await page
		.getByRole("button", { name: "Ações da planta Planta baixa 903" })
		.click();
	await expect(
		page.getByRole("menuitem", { name: /Revisão anterior/ }),
	).toContainText("1 pendente");
});

test("moves a pin from the General plan to its discipline plan from the pin menu (#494)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const plumbing = discipline("base", "Hidráulica");
	const general = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 903",
	});
	await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: plumbing.id,
		name: "Hidráulica 903",
	});
	await createPin(page.request, {
		projectId,
		planId: general.id,
		disciplineId: plumbing.id,
		title: "Registro do chuveiro pingando",
		x: 0.62,
		y: 0.3,
	});
	await page.goto(
		`/projects/${projectId}/locations/${unitId}?plan=${general.id}`,
	);

	await page
		.getByRole("button", { name: /Registro do chuveiro pingando/ })
		.click();
	await page.getByRole("button", { name: "Ações do pin 1" }).click();
	await page
		.getByRole("menuitem", { name: "Mover para Hidráulica 903" })
		.click();
	const drawing = await tapOn(page, "Hidráulica 903", 0.4, 0.6);
	await expect(
		page.getByText("Pin 1 movido para Hidráulica 903."),
	).toBeVisible();
	const marker = page
		.getByRole("region", { name: "Planta: Hidráulica 903" })
		.getByRole("img", { name: "Pin 1", exact: true });
	await expect
		.poll(() => tipOffset(drawing, marker, 0.4, 0.6))
		.toBeLessThanOrEqual(2);
});
