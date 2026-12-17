import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { savePlan } from "../plans/savePlan";

test.use({ storageState: { cookies: [], origins: [] } });

test("opens the saved plan from a unit and zooms the decoded drawing (#482)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const projectId = randomUUID();
	const tower = randomUUID();
	const floor = randomUUID();
	const unit = randomUUID();
	const base = `/api/projects/${projectId}`;

	await expect(
		await page.request.post("/api/projects", {
			data: { id: projectId, name: "Residencial Aroeira", units: 20 },
		}),
	).toBeOK();
	await expect(
		await page.request.post(`${base}/structure`, {
			data: {
				locations: [
					{
						id: tower,
						parentId: null,
						type: "tower",
						name: "Torre A",
						position: 0,
					},
					{
						id: floor,
						parentId: tower,
						type: "floor",
						name: "9º andar",
						position: 0,
					},
					{ id: unit, parentId: floor, type: "unit", name: "903", position: 0 },
				],
			},
		}),
	).toBeOK();
	const response = await page.request.get(`${base}/disciplines`);
	await expect(response).toBeOK();
	const disciplines: { items: { id: string; type: string }[] } =
		await response.json();
	const general = disciplines.items.find(({ type }) => type === "general");
	if (!general) throw new Error("The project has no Geral discipline");

	await savePlan(page.request, {
		projectId,
		locationIds: [unit],
		disciplineId: general.id,
		name: "Planta baixa 903",
	});
	await page.goto(`/projects/${projectId}/locations/${tower}`);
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
