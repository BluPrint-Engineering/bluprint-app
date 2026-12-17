import { expect, type Page, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

async function openPlanWithTwoPins(page: Page) {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("base", "Hidráulica").id,
		name: "Hidráulica 903",
	});
	const shower = await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Registro do chuveiro pingando",
		x: 0.3,
		y: 0.3,
	});
	await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Sifão da pia solto",
		x: 0.7,
		y: 0.6,
	});
	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	await expect(
		page.getByRole("img", { name: "Planta: Hidráulica 903" }),
	).toHaveJSProperty("complete", true);
	return { projectId, shower };
}

test("completes a pin from its card, undoes it from the notice, then opens it from the card's bottom strip (#492)", async ({
	page,
}) => {
	await openPlanWithTwoPins(page);
	const onPlan = page.getByRole("region", { name: "Planta: Hidráulica 903" });
	const list = page.getByRole("list", { name: "Pins" });

	await list
		.getByRole("listitem")
		.filter({ hasText: "Sifão da pia solto" })
		.getByRole("button", { name: "Concluir pin 2" })
		.click();
	await expect(page.getByText("Pin 2 concluído.")).toBeVisible();
	await expect(list.getByText("Sifão da pia solto")).toHaveCount(0);
	await expect(onPlan.getByRole("img", { name: /^Pin 2/ })).toHaveCount(0);

	await page.getByRole("button", { name: "Desfazer" }).click();
	await expect(list.getByText("Sifão da pia solto")).toBeVisible();
	await expect(
		onPlan.getByRole("img", { name: "Pin 2", exact: true }),
	).toBeVisible();

	const card = list
		.getByRole("listitem")
		.filter({ hasText: "Sifão da pia solto" });
	const box = await card.boundingBox();
	if (!box) throw new Error("The card is not on screen");
	await card.click({ position: { x: 24, y: box.height - 12 } });
	await expect(page.getByRole("region", { name: "Pin 2" })).toBeVisible();
});

test("completes, reopens and deletes a pin from its detail (#492)", async ({
	page,
}) => {
	const { projectId, shower } = await openPlanWithTwoPins(page);
	await expect(
		await page.request.post(
			`/api/projects/${projectId}/pins/${shower.id}/comments`,
			{ data: { text: "O encanador passa na sexta." } },
		),
	).toBeOK();
	const onPlan = page.getByRole("region", { name: "Planta: Hidráulica 903" });
	await page
		.getByRole("button", { name: /Registro do chuveiro pingando/ })
		.click();
	const detail = page.getByRole("region", { name: "Pin 1" });

	await detail.getByRole("button", { name: "Concluir" }).click();
	await expect(detail.getByText("Concluído")).toBeVisible();
	await expect(
		onPlan.getByRole("img", { name: "Pin 1, concluído, selecionado" }),
	).toBeVisible();
	await detail.getByRole("button", { name: "Reabrir" }).click();
	await expect(detail.getByText("Pendente")).toBeVisible();
	await expect(
		onPlan.getByRole("img", { name: "Pin 1, selecionado" }),
	).toBeVisible();

	await detail.getByRole("button", { name: "Ações do pin 1" }).click();
	await page.getByRole("menuitem", { name: "Excluir pin" }).click();
	const confirm = page.getByRole("alertdialog", { name: "Excluir o pin 1?" });
	await expect(
		confirm.getByText("1 foto e 1 comentário saem junto."),
	).toBeVisible();
	await confirm.getByRole("button", { name: "Excluir pin" }).click();

	await expect(page.getByText("Pin 1 excluído.")).toBeVisible();
	await expect(page.getByRole("heading", { name: "Pins" })).toBeVisible();
	await expect(
		page
			.getByRole("list", { name: "Pins" })
			.getByText("Registro do chuveiro pingando"),
	).toHaveCount(0);
	await expect(onPlan.getByRole("img", { name: /^Pin 1/ })).toHaveCount(0);
	const gone = await page.request.get(
		`/api/projects/${projectId}/pins/${shower.id}`,
	);
	expect(gone.status()).toBe(404);
});
