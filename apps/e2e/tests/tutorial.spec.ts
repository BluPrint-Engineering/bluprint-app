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

test("Entendi on the last stop saves only chapter 1 and returns focus to Tutorial", async ({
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
		await expect(page.getByRole("button", { name: "Próximo" })).toBeFocused();
		await page.getByRole("button", { name: "Próximo" }).click();
	}
	await expect(page.getByRole("button", { name: "Entendi" })).toBeFocused();
	const saved = page.waitForRequest(
		(request) =>
			request.method() === "PUT" && request.url().endsWith("/api/me/tutorial"),
	);
	await page.getByRole("button", { name: "Entendi" }).click();
	expect((await saved).postDataJSON()).toEqual({
		chapters: ["structure.towers"],
	});
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeFocused();
});

test("a long obra name wraps beside the Tutorial button instead of running under it", async ({
	page,
}) => {
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	await page.goto(wizard);
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);

	await page
		.getByRole("link", { name: "Casa do Tutorial" })
		.evaluate((link) => {
			if (link.lastChild)
				link.lastChild.textContent = "Condomínio Residencial ".repeat(5).trim();
		});

	const back = await page
		.getByRole("link", { name: /^Condomínio Residencial/ })
		.boundingBox();
	const button = await page
		.getByRole("button", { name: "Tutorial", exact: true })
		.boundingBox();
	expect(back && button && back.x + back.width <= button.x).toBe(true);
});

test("a failed read of the seen chapters does not open the tutorial, and the button still does", async ({
	page,
	isMobile,
}) => {
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	let aborted = 0;
	await page.route("**/api/me/tutorial", (route) => {
		aborted += 1;
		return route.abort();
	});

	await page.goto(wizard);

	await expect.poll(() => aborted).toBeGreaterThanOrEqual(2);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeVisible();
	await page.waitForLoadState("networkidle");
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	await expect(chapter(page, isMobile ? 3 : 4)).toBeVisible();
});

test("a delivered obra never opens the tutorial", async ({ page }) => {
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	const projectId = wizard.match(/\/projects\/([0-9a-f-]{36})\//)?.[1];
	const delivered = await page.request.post(
		`/api/projects/${projectId}/delivery`,
	);
	expect(delivered.ok()).toBe(true);

	await page.goto(wizard);

	await expect(
		page.getByText("A obra foi entregue", { exact: true }),
	).toBeVisible();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toHaveCount(0);
});
