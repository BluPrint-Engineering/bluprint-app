import { expect, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

test("renames a plan and deletes one without pins from the menu on its pill (#483)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 903",
	});
	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);

	await page
		.getByRole("button", { name: "Ações da planta Planta baixa 903" })
		.click();
	await page.getByRole("menuitem", { name: "Renomear" }).click();
	const name = page.getByRole("textbox", { name: "Nome" });
	await expect(name).toHaveValue("Planta baixa 903");
	await name.fill("Planta revisada 903");
	await page.getByRole("button", { name: "Salvar" }).click();
	await expect(
		page.getByRole("region", { name: "Planta: Planta revisada 903" }),
	).toBeVisible();

	await page
		.getByRole("button", { name: "Ações da planta Planta revisada 903" })
		.click();
	await page.getByRole("menuitem", { name: "Apagar planta" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog.getByText("Não dá para desfazer.")).toBeVisible();
	await dialog.getByRole("button", { name: "Apagar planta" }).click();
	await expect(page.getByText("Nenhuma planta neste local")).toBeVisible();
	await expect(page.getByRole("region", { name: /^Planta:/ })).toHaveCount(0);
});

test("opens Subir planta with the location and the discipline of the plan (#483)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const general = discipline("general");
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: general.id,
		name: "Planta baixa 903",
	});
	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);

	await page
		.getByRole("button", { name: "Ações da planta Planta baixa 903" })
		.click();
	await page.getByRole("menuitem", { name: "Subir revisão" }).click();
	await expect(page).toHaveURL(
		new RegExp(
			`/plans/new\\?.*(location=${unitId}.*discipline=${general.id}|discipline=${general.id}.*location=${unitId})`,
		),
	);
});
