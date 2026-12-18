import { fileURLToPath } from "node:url";
import { expect, type Page, type Route, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { tapPlanAt } from "../pins/tapPlanAt";
import { savePlan } from "../plans/savePlan";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

const PHOTO = fileURLToPath(
	new URL("../fixtures/shower-photo.jpg", import.meta.url),
);

function enlarged(page: Page) {
	return page.getByRole("dialog").getByRole("img", { name: "Imagem ampliada" });
}

async function savedPhotos(page: Page, projectId: string, pinId: string) {
	const response = await page.request.get(
		`/api/projects/${projectId}/pins/${pinId}`,
	);
	await expect(response).toBeOK();
	const { photos }: { photos: { id: string; fileId: string }[] } =
		await response.json();
	return photos;
}

test("turns a photo in the viewer while creating the pin, saves, and opens the turned photo again (#600)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"905",
	);
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 905",
	});
	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	await tapPlanAt(page, "Planta baixa 905", { x: 0.4, y: 0.5 });

	const form = page.getByRole("form", { name: "Pin novo" });
	await form.getByTestId("photo-input").setInputFiles(PHOTO);
	await expect(enlarged(page)).toHaveJSProperty("naturalWidth", 1227);
	await page.getByRole("button", { name: "Girar" }).click();
	await expect(enlarged(page)).toHaveJSProperty("naturalWidth", 2048);
	await expect(enlarged(page)).toHaveJSProperty("naturalHeight", 1227);
	await page.getByRole("button", { name: "Concluir" }).click();
	await expect(page.getByRole("dialog")).toBeHidden();

	await form.getByLabel("Título").fill("Rejunte solto no box");
	await form.getByRole("radio", { name: "Hidráulica" }).click();
	await form.getByRole("button", { name: "Salvar pin" }).click();
	await expect(page.getByText("Pin 1 salvo.")).toBeVisible();

	await page
		.getByRole("list", { name: "Pins" })
		.getByRole("button", { name: /Rejunte solto no box/ })
		.click();
	await page.getByRole("button", { name: "Foto 1" }).click();
	await expect(enlarged(page)).toHaveJSProperty("naturalWidth", 2048);
	await expect(enlarged(page)).toHaveJSProperty("naturalHeight", 1227);
});

test("adds, crops, swaps and deletes the photos of a saved pin, each one saved at once (#600)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"906",
	);
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("base", "Hidráulica").id,
		name: "Hidráulica 906",
	});
	const pin = await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Registro pingando",
		x: 0.3,
		y: 0.4,
	});
	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	await page.getByRole("button", { name: /Registro pingando/ }).click();
	const detail = page.getByRole("region", { name: "Pin 1" });

	await detail.getByTestId("photo-input").setInputFiles(PHOTO);
	await expect(page.getByText("Foto 2 de 2")).toBeVisible();
	expect(await savedPhotos(page, projectId, pin.id)).toHaveLength(2);
	await page.getByRole("button", { name: "Concluir" }).click();
	await expect(detail.getByRole("button", { name: "Foto 2" })).toBeVisible();
	await expect(
		detail.getByRole("button", { name: "Foto", exact: true }),
	).toBeVisible();

	await detail.getByRole("button", { name: "Foto 2" }).click();
	await page.getByRole("button", { name: "Recortar" }).click();
	await page.getByRole("button", { name: "Confirmar" }).click();
	await expect(enlarged(page)).toHaveJSProperty("naturalWidth", 982);
	await expect(enlarged(page)).toHaveJSProperty("naturalHeight", 1638);

	const before = (await savedPhotos(page, projectId, pin.id))[1];
	await page.getByRole("button", { name: "Trocar" }).click();
	await page.getByRole("button", { name: "Escolher outra" }).click();
	await page.getByTestId("replace-input").setInputFiles(PHOTO);
	await expect(enlarged(page)).toHaveJSProperty("naturalWidth", 1227);
	const [, after] = await savedPhotos(page, projectId, pin.id);
	expect(after?.id).toBe(before?.id);
	expect(after?.fileId).not.toBe(before?.fileId);

	await page.getByRole("button", { name: "Apagar" }).click();
	await page
		.getByRole("alertdialog")
		.getByRole("button", { name: "Apagar" })
		.click();
	await expect
		.poll(async () => (await savedPhotos(page, projectId, pin.id)).length)
		.toBe(1);
	await expect(page.getByRole("dialog")).toBeHidden();

	await detail.getByRole("button", { name: "Foto 1" }).click();
	await expect(page.getByRole("button", { name: "Apagar" })).toBeHidden();
	await expect(page.getByRole("button", { name: "Girar" })).toBeVisible();
});

test("keeps a photo that failed to save, across leaving the pin, and saves it on Tentar de novo (#600)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"907",
	);
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("base", "Hidráulica").id,
		name: "Hidráulica 907",
	});
	const pin = await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Registro pingando",
		x: 0.3,
		y: 0.4,
	});
	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	const detail = page.getByRole("region", { name: "Pin 1" });
	const open = () =>
		page.getByRole("button", { name: /Registro pingando/ }).click();
	const photosApi = `**/api/projects/${projectId}/pins/${pin.id}/photos**`;
	const offline = (route: Route) =>
		route.request().method() === "POST" ? route.abort() : route.fallback();

	await open();
	await page.route(photosApi, offline);
	await detail.getByTestId("photo-input").setInputFiles(PHOTO);
	await expect(detail.getByAltText("Foto ainda não salva")).toBeVisible();
	expect(await savedPhotos(page, projectId, pin.id)).toHaveLength(1);

	await page.getByRole("button", { name: "Pins", exact: true }).click();
	await open();
	await page.unroute(photosApi, offline);
	await detail.getByRole("button", { name: "Tentar de novo" }).click();
	await expect(detail.getByAltText("Foto ainda não salva")).toBeHidden();
	expect(await savedPhotos(page, projectId, pin.id)).toHaveLength(2);

	const [, second] = await savedPhotos(page, projectId, pin.id);
	await detail.getByRole("button", { name: "Foto 2" }).click();
	await page.route(photosApi, offline);
	await page.getByRole("button", { name: "Girar" }).click();
	await expect(
		page.getByRole("dialog").getByRole("button", { name: "Tentar de novo" }),
	).toBeVisible();
	await page.unroute(photosApi, offline);
	await page
		.getByRole("dialog")
		.getByRole("button", { name: "Tentar de novo" })
		.click();
	await expect
		.poll(async () => (await savedPhotos(page, projectId, pin.id))[1]?.fileId)
		.not.toBe(second?.fileId);
});
