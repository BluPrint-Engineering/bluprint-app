import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const TWO_PAGE_PLAN = fileURLToPath(
	new URL("../fixtures/two-page-plan.pdf", import.meta.url),
);
const A4_PORTRAIT_AT_4096_PX = { width: 2896, height: 4096 };
const IPHONE_IOS_18 =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

test.use({
	storageState: { cookies: [], origins: [] },
	userAgent: async ({ userAgent, isMobile }, use) => {
		await use(isMobile ? IPHONE_IOS_18 : userAgent);
	},
});

async function createUnit(page: Page) {
	const signedUp = await page.request.post("/api/auth/sign-up/email", {
		data: {
			name: "Planta Teste",
			email: `planta-${randomUUID()}@e2e.test`,
			password: "tres-lajes-e-um-prumo",
		},
	});
	expect(signedUp.ok()).toBe(true);

	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Residencial Aroeira", units: 20 },
	});
	expect(created.ok()).toBe(true);

	const tower = randomUUID();
	const floor = randomUUID();
	const unit = randomUUID();
	const structure = await page.request.post(
		`/api/projects/${projectId}/structure`,
		{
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
						name: "1º andar",
						position: 0,
					},
					{ id: unit, parentId: floor, type: "unit", name: "101", position: 0 },
				],
			},
		},
	);
	expect(structure.ok()).toBe(true);
	return { projectId, unit };
}

function sentRequests(page: Page) {
	const sent: string[] = [];
	page.on("request", (request) => {
		if (request.method() !== "GET") {
			sent.push(`${request.method()} ${request.url()}`);
		}
	});
	return sent;
}

test("turns page 2 of a two-page PDF into a 4096 px preview without sending the file (#479)", async ({
	page,
	isMobile,
}) => {
	const { projectId, unit } = await createUnit(page);
	const sent = sentRequests(page);

	await page.goto(`/projects/${projectId}/plans/new?location=${unit}`);
	await expect(
		page.getByRole("heading", { level: 1, name: "Subir planta" }),
	).toBeVisible();
	await expect(page.getByRole("link", { name: "101" })).toBeVisible();

	const chooser = page.waitForEvent("filechooser");
	await page.getByRole("button", { name: "Escolher arquivo" }).click();
	await (await chooser).setFiles(TWO_PAGE_PLAN);

	await expect(page.getByText("two-page-plan.pdf · 2 páginas")).toBeVisible();
	const pages = page.getByRole("list", { name: "Páginas do PDF" });
	await expect(
		pages.getByRole("button", { name: "Pavimento tipo Página 1" }),
	).toBeVisible();
	const second = pages.getByRole("button", { name: "Página 2 Sem título" });
	await second.click();
	await expect(second).toHaveAttribute("aria-pressed", "true");

	if (isMobile) {
		await page.getByRole("button", { name: "Continuar" }).click();
		await expect(
			page
				.getByRole("list", { name: "Passos" })
				.getByRole("listitem")
				.filter({ hasText: "Prévia" }),
		).toHaveAttribute("aria-current", "step");
	}

	const preview = page.getByRole("img", { name: "Prévia da página 2" });
	await expect(preview).toBeVisible();
	await expect
		.poll(() =>
			preview.evaluate((image) => ({
				width: image.naturalWidth,
				height: image.naturalHeight,
			})),
		)
		.toEqual(A4_PORTRAIT_AT_4096_PX);
	expect(sent).toEqual([]);
});
