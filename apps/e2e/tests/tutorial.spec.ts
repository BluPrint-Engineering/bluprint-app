import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

const PASSWORD = "tres-lajes-e-um-prumo";

test.use({
	storageState: { cookies: [], origins: [] },
	reducedMotion: "reduce",
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

async function signUpWithAnObra(page: Page, email: string) {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Ana da Obra");
	await page.getByLabel("E-mail").fill(email);
	await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");
	await page.goto("/projects/new");
	await page.getByLabel("Nome da obra").fill("Casa do Tutorial");
	await page.getByLabel("Unidades reservadas").fill("5");
	await page.getByRole("button", { name: "Criar obra" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/configuration$/);
	return page.url().replace(/\/configuration$/, "/structure/new");
}

const chapter = (page: Page, size: number) =>
	page.getByRole("dialog", { name: new RegExp(`^Tutorial · 1 de ${size}$`) });

test("first time shows chapter 1, Pular ends it, and neither a reload nor another browser of the same person shows it again", async ({
	page,
	browser,
	isMobile,
}) => {
	const size = isMobile ? 3 : 4;
	const email = `tutorial-${randomUUID()}@e2e.test`;
	const wizard = await signUpWithAnObra(page, email);

	await page.goto(wizard);
	await expect(chapter(page, size)).toBeVisible();
	await expect(page.getByRole("button", { name: "Próximo" })).toBeFocused();
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeFocused();

	await page.reload();
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeVisible();
	await expect(page.getByRole("dialog")).toHaveCount(0);

	const other = await browser.newContext({
		viewport: page.viewportSize(),
		extraHTTPHeaders: {
			"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
		},
	});
	try {
		const second = await other.newPage();
		await second.goto("/login");
		await second.getByLabel("E-mail").fill(email);
		await second.getByLabel("Senha", { exact: true }).fill(PASSWORD);
		await second.getByRole("button", { name: "Entrar" }).click();
		await expect(second).toHaveURL("/projects");
		await second.goto(wizard);
		await expect(
			second.getByRole("button", { name: "Tutorial", exact: true }),
		).toBeVisible();
		await expect(second.getByRole("dialog")).toHaveCount(0);

		await second.getByRole("button", { name: "Tutorial", exact: true }).click();
		await expect(chapter(second, size)).toBeVisible();
	} finally {
		await other.close();
	}
});

test("Entendi on the last stop closes only chapter 1, and the balloon stays above the bottom bar on a phone", async ({
	page,
	isMobile,
}) => {
	const size = isMobile ? 3 : 4;
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);

	await page.goto(wizard);
	for (let stop = 1; stop < size; stop++) {
		await expect(
			page.getByRole("dialog", {
				name: new RegExp(`^Tutorial · ${stop} de ${size}$`),
			}),
		).toBeVisible();
		if (isMobile) {
			const balloon = await page.getByRole("dialog").boundingBox();
			const bar = await page
				.getByRole("button", { name: /^Continuar · / })
				.boundingBox();
			expect(balloon && bar && balloon.y + balloon.height <= bar.y).toBe(true);
		}
		await expect(page.getByRole("button", { name: "Próximo" })).toBeFocused();
		await page.getByRole("button", { name: "Próximo" }).click();
	}
	await expect(page.getByRole("button", { name: "Entendi" })).toBeFocused();
	await page.getByRole("button", { name: "Entendi" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeFocused();
});
