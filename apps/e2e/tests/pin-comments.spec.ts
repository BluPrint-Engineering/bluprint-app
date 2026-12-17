import { expect, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

test("comments on a pin and shows the completed line (#495)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"904",
	);
	const plumbing = discipline("base", "Hidráulica");
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: plumbing.id,
		name: "Hidráulica 904",
	});
	const pin = await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Registro do chuveiro pingando",
		x: 0.42,
		y: 0.3,
	});
	const completed = await page.request.post(
		`/api/projects/${projectId}/pins/${pin.id}/complete`,
	);
	expect(completed.ok()).toBe(true);

	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	await page.getByRole("radio", { name: /Todos/ }).click();
	await page
		.getByRole("button", { name: /Registro do chuveiro pingando/ })
		.click();
	const detail = page.getByRole("region", { name: "Pin 1" });
	await expect(detail.getByText(`Concluiu · ${admin.name}`)).toBeVisible();

	await detail
		.getByRole("textbox", { name: "Comentário" })
		.fill("Trocar o reparo.");
	await detail.getByRole("button", { name: "Enviar comentário" }).click();
	const rows = detail
		.getByRole("list", { name: "Histórico" })
		.getByRole("listitem");
	await expect(rows).toHaveCount(2);
	await expect(rows.nth(0)).toContainText(`Concluiu · ${admin.name}`);
	await expect(rows.nth(1)).toContainText(admin.name);
	await expect(rows.nth(1)).toContainText("Trocar o reparo.");
	await expect(detail.getByRole("textbox", { name: "Comentário" })).toHaveValue(
		"",
	);

	const delivered = await page.request.post(
		`/api/projects/${projectId}/delivery`,
	);
	expect(delivered.ok()).toBe(true);
	await page.reload();
	await page.getByRole("radio", { name: /Todos/ }).click();
	await page
		.getByRole("button", { name: /Registro do chuveiro pingando/ })
		.click();
	const closed = page.getByRole("region", { name: "Pin 1" });
	await expect(closed.getByText("Trocar o reparo.")).toBeVisible();
	await expect(closed.getByRole("textbox", { name: "Comentário" })).toHaveCount(
		0,
	);
});
