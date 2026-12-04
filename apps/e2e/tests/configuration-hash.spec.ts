import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

test("opening configuration#tipologias shows Tipologias", async ({ page }) => {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Hash Test");
	await page.getByLabel("E-mail").fill(`hash-${randomUUID()}@e2e.test`);
	await page.getByLabel("Senha", { exact: true }).fill("tres-lajes-e-um-prumo");
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");

	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Hash building", units: 20 },
	});
	expect(created.ok()).toBe(true);

	await page.goto(`/projects/${projectId}/configuration#tipologias`);
	await expect(page).toHaveURL(/#tipologias$/);
	await expect(
		page.getByRole("heading", { name: "Tipologias", exact: true }),
	).toBeInViewport();
});
