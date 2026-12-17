import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { uuidV7 } from "../../web/src/lib/uuidV7";
import { createOrganization, signInAs } from "../accounts";
import { tipOffset } from "../pins/tipOffset";
import { savePlan } from "../plans/savePlan";
import { SEED_PASSWORD } from "../seed-account";
import { createUnit } from "../structure/createUnit";

test.use({ storageState: { cookies: [], origins: [] } });

const PHOTO = fileURLToPath(
	new URL("../fixtures/shower-photo.jpg", import.meta.url),
);

async function storedPhotoLink(page: Page, projectId: string, planId: string) {
	const base = `/api/projects/${projectId}`;
	const listed = await page.request.get(`${base}/plans/${planId}/pins`);
	await expect(listed).toBeOK();
	const { items }: { items: { id: string }[] } = await listed.json();
	const [saved] = items;
	if (!saved) throw new Error("The plan has no pin");
	const detail = await page.request.get(`${base}/pins/${saved.id}`);
	await expect(detail).toBeOK();
	const { photos }: { photos: { fileId: string }[] } = await detail.json();
	const [first] = photos;
	if (!first) throw new Error("The pin has no photo");
	const link = await page.request.get(`/api/files/${first.fileId}`, {
		maxRedirects: 0,
	});
	const stored = link.headers().location;
	if (!stored) throw new Error("The API gave no link to the photo");
	return stored;
}

function confirmedUploads(page: Page, count: number) {
	let seen = 0;
	return page.waitForResponse((response) => {
		const { pathname } = new URL(response.url());
		if (!/\/files\/[^/]+\/confirm$/.test(pathname) || !response.ok()) {
			return false;
		}
		seen += 1;
		return seen === count;
	});
}

async function tapPlanAt(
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

test("creates a pin by tapping the plan, with a photo, and finds it at the same point after a reload (#490)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"903",
	);
	await expect(
		await page.request.post(
			`/api/projects/${projectId}/locations/${unitId}/rooms`,
			{ data: { id: uuidV7(), name: "Banheiro social" } },
		),
	).toBeOK();
	const geral = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 903",
	});

	await page.goto(
		`/projects/${projectId}/locations/${unitId}?plan=${geral.id}`,
	);
	const drawing = page.getByRole("img", { name: "Planta: Planta baixa 903" });
	await expect(page.getByText("Nenhum pin nesta planta")).toBeVisible();
	const point = await tapPlanAt(page, "Planta baixa 903", { x: 0.4, y: 0.55 });

	const form = page.getByRole("form", { name: "Pin novo" });
	await expect(form).toBeVisible();
	const uploaded = confirmedUploads(page, 2);
	await form.getByTestId("photo-input").setInputFiles(PHOTO);
	await expect(form.getByRole("img", { name: "Foto 1" })).toBeVisible();
	await uploaded;
	await form.getByLabel("Título").fill("Infiltração no teto do box");
	await form.getByLabel("Cômodo").selectOption("Banheiro social");
	await form.getByRole("radio", { name: "Hidráulica" }).click();
	await form.getByRole("button", { name: "Salvar pin" }).click();

	await expect(page.getByText("Pin 1 salvo.")).toBeVisible();
	await expect(form).toBeHidden();
	await page.reload();
	await expect(drawing).toHaveJSProperty("complete", true);
	const marker = page
		.getByRole("region", { name: "Planta: Planta baixa 903" })
		.getByRole("img", { name: "Pin 1", exact: true });
	await expect(marker).toBeVisible();
	await expect
		.poll(() => tipOffset(drawing, marker, point.x, point.y))
		.toBeLessThanOrEqual(1);
	const listed = page.getByRole("list", { name: "Pins" }).getByRole("listitem");
	await expect(listed).toHaveCount(1);
	await expect(listed).toContainText("Infiltração no teto do box");
	await expect(listed).toContainText(
		"Banheiro social · Hidráulica · Sem empresa",
	);

	const viewer = await page.context().newPage();
	const link = await storedPhotoLink(page, projectId, geral.id);
	await viewer.setContent(
		`<img alt="Foto salva" src="${link.replaceAll("&", "&amp;")}">`,
	);
	const stored = viewer.getByRole("img", { name: "Foto salva" });
	await expect(stored).toHaveJSProperty("naturalHeight", 2048);
	await expect(stored).toHaveJSProperty("naturalWidth", 1227);
});

test("keeps a photo taken before the session ended when the sign-in page reloads, and saves the pin with it (#490)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"904",
	);
	const geral = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: discipline("general").id,
		name: "Planta baixa 904",
	});
	await page.goto(
		`/projects/${projectId}/locations/${unitId}?plan=${geral.id}`,
	);
	await tapPlanAt(page, "Planta baixa 904", { x: 0.3, y: 0.4 });
	const form = page.getByRole("form", { name: "Pin novo" });
	const uploaded = confirmedUploads(page, 2);
	await form.getByTestId("photo-input").setInputFiles(PHOTO);
	await uploaded;
	await form.getByLabel("Título").fill("Rejunte faltando no piso");
	await form.getByRole("radio", { name: "Hidráulica" }).click();

	await page.context().clearCookies();
	await form.getByRole("button", { name: "Salvar pin" }).click();
	await expect(page).toHaveURL(/\/login\?redirect=/);
	await page.reload();
	await page.getByLabel("E-mail").fill(admin.email);
	await page.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
	await page.getByRole("button", { name: "Entrar" }).click();

	await expect(form.getByLabel("Título")).toHaveValue(
		"Rejunte faltando no piso",
	);
	await expect(form.getByRole("radio", { name: "Hidráulica" })).toBeChecked();
	const restored = form.getByRole("img", { name: "Foto 1" });
	await expect(restored).toHaveJSProperty("complete", true);
	expect(
		await restored.evaluate((image: HTMLImageElement) => image.naturalWidth),
	).toBeGreaterThan(0);
	await form.getByRole("button", { name: "Salvar pin" }).click();

	await expect(page.getByText("Pin 1 salvo.")).toBeVisible();
	await expect(
		page.getByRole("list", { name: "Pins" }).getByRole("listitem"),
	).toContainText("Rejunte faltando no piso");
	await storedPhotoLink(page, projectId, geral.id);
});
