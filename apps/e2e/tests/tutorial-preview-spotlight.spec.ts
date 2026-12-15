import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

test.use({
	storageState: { cookies: [], origins: [] },
	reducedMotion: "reduce",
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

async function openPreviewStep(page: Page) {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Ana da Obra");
	await page.getByLabel("E-mail").fill(`spotlight-${randomUUID()}@e2e.test`);
	await page.getByLabel("Senha", { exact: true }).fill("tres-lajes-e-um-prumo");
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");
	await page.goto("/projects/new");
	await page.getByLabel("Nome da obra").fill("Casa do Destaque");
	await page.getByLabel("Unidades reservadas").fill("5");
	await page.getByRole("button", { name: "Criar obra" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/configuration$/);
	const wizard = page.url().replace(/\/configuration$/, "/structure/new");

	const seen = [
		"structure.towers",
		"structure.areas",
		"structure.types",
		"structure.disciplines",
	];
	await page.route("**/api/me/tutorial", (route) =>
		route.fulfill({ json: { seen } }),
	);
	await page.goto(wizard);
	await page.getByLabel("Primeiro andar").fill("1");
	await page.getByLabel("Último andar").fill("8");
	await page.getByLabel("Finais").fill("01, 02, 03, 04");
	for (const step of ["Áreas comuns", "Tipologias", "Disciplinas", "Prévia"]) {
		await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	}
	await expect(
		page.getByRole("dialog", { name: /^Tutorial · 1 de 2$/ }),
	).toBeVisible();
	await page.waitForTimeout(800);
}

async function rowTop(page: Page) {
	return (await page.locator('[data-tour="facade"]').boundingBox())?.y ?? 0;
}

async function rowCoveredByTheBar(page: Page) {
	return page.evaluate(() => {
		const row = document
			.querySelector('[data-tour="facade"]')
			?.getBoundingClientRect();
		const hint = [...document.querySelectorAll("p[aria-live=polite]")].find(
			(p) => p.textContent?.startsWith("Toque para"),
		);
		const bar = hint?.parentElement?.getBoundingClientRect();
		if (!row || !bar) throw new Error("row or mark bar missing");
		return Math.max(
			0,
			Math.min(bar.bottom, row.bottom) - Math.max(bar.top, row.top),
		);
	});
}

test("on a phone the Prévia spotlight row is never under the mark bar, on opening or after dragging up", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "the Prévia chapter exists only on a phone");
	await openPreviewStep(page);

	expect(await rowCoveredByTheBar(page)).toBe(0);
	for (const drag of [20, 20, 20]) {
		const before = await rowTop(page);
		await page.evaluate(
			(top) => window.scrollBy({ top, behavior: "instant" }),
			drag,
		);
		await page.waitForTimeout(400);
		expect(before - (await rowTop(page)), `drag of ${drag}px`).toBe(drag);
		expect(await rowCoveredByTheBar(page), `after dragging ${drag}px`).toBe(0);
	}
});
