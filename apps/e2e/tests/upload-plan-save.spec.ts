import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { createUnit } from "../upload-plan";

const TWO_PAGE_PLAN = fileURLToPath(
	new URL("../fixtures/two-page-plan.pdf", import.meta.url),
);
const PLAN_PHOTO = fileURLToPath(
	new URL("../fixtures/floor-plan.jpg", import.meta.url),
);
const IPHONE_IOS_18 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

test.use({
	storageState: { cookies: [], origins: [] },
	userAgent: async ({ userAgent, isMobile }, use) => {
		await use(isMobile ? IPHONE_IOS_18 : userAgent);
	},
});

async function pickPlan(page: Page, file: string) {
	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "Escolher arquivo" }).click();
	await (await chooser).setFiles(file);
}

async function continueOnPhone(page: Page, isMobile: boolean, steps: number) {
	if (!isMobile) return;
	for (let step = 0; step < steps; step += 1) {
		await page.getByRole("button", { name: "Continuar" }).click();
	}
}

test("saves a PDF page as a plan and offers another page (#480)", async ({
	page,
	isMobile,
}) => {
	test.setTimeout(90_000);
	const { projectId, unit } = await createUnit(page);
	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, TWO_PAGE_PLAN);
	await page.getByRole("button", { name: "Pavimento tipo Página 1" }).click();
	await continueOnPhone(page, isMobile, 2);

	await expect(
		page.getByRole("textbox", { name: "Nome da planta" }),
	).toHaveValue("Pavimento tipo");
	await expect(
		page.getByText("Veio do título da página no PDF."),
	).toBeVisible();
	await page.getByRole("button", { name: "Salvar na 101" }).click();
	await expect(page.getByText("Planta salva na 101.")).toBeVisible({
		timeout: 60_000,
	});
	const another = page.getByRole("button", { name: "Outra página" });
	await expect(another).toBeVisible();

	const listed = await page.request.get(
		`/api/projects/${projectId}/locations/${unit}/plans`,
	);
	expect(listed.ok()).toBe(true);
	const body = (await listed.json()) as {
		items: { name: string; locationId: string; supersededAt: string | null }[];
	};
	expect(body.items).toEqual([
		expect.objectContaining({
			name: "Pavimento tipo",
			locationId: unit,
			supersededAt: null,
		}),
	]);

	await another.click();
	await expect(
		page.getByRole("button", { name: "Pavimento tipo Página 1" }),
	).toHaveAttribute("aria-pressed", "false");
});

test("saves an image without offering another page (#480)", async ({
	page,
	isMobile,
}) => {
	test.setTimeout(90_000);
	const { projectId, unit } = await createUnit(page);
	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await pickPlan(page, PLAN_PHOTO);
	await continueOnPhone(page, isMobile, 1);

	await expect(
		page.getByRole("textbox", { name: "Nome da planta" }),
	).toHaveValue("floor-plan");
	await expect(page.getByText("Veio do nome do arquivo.")).toBeVisible();
	await page.getByRole("button", { name: "Salvar na 101" }).click();
	await expect(page.getByText("Planta salva na 101.")).toBeVisible({
		timeout: 60_000,
	});
	await expect(page.getByRole("button", { name: "Outra página" })).toHaveCount(
		0,
	);
	const listed = await page.request.get(
		`/api/projects/${projectId}/locations/${unit}/plans`,
	);
	expect(listed.ok()).toBe(true);
	const body = (await listed.json()) as { items: { name: string }[] };
	expect(body.items).toEqual([expect.objectContaining({ name: "floor-plan" })]);
});
