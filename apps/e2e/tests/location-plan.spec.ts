import { expect, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

test("opens the saved plan from a unit and zooms the decoded drawing (#482)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, towerId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);

	await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 903",
	});
	await page.goto(`/projects/${projectId}/locations/${towerId}`);
	await page.getByRole("link", { name: "Unidade 903", exact: true }).click();
	await expect(page.getByRole("radio", { name: "Planta" })).toBeChecked();
	const drawing = page.getByRole("img", { name: "Planta: Planta baixa 903" });
	await expect(drawing).toBeVisible();
	await expect(drawing).toHaveJSProperty("naturalWidth", 1600);
	const widthOnScreen = () =>
		drawing.evaluate((element) => element.getBoundingClientRect().width);
	const fit = await widthOnScreen();
	await page.getByRole("button", { name: "Aproximar" }).click();
	await expect.poll(widthOnScreen).toBeGreaterThan(fit);
});
