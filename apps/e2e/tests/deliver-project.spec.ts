import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const ADMIN_NAME = "Entrega Teste";
const PROJECT_NAME = "Residencial Entrega";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

test("an admin delivers a project, and it stays closed after a reload", async ({
	page,
}) => {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill(ADMIN_NAME);
	await page.getByLabel("E-mail").fill(`entrega-${randomUUID()}@e2e.test`);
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
		data: { id: projectId, name: PROJECT_NAME, units: 20 },
	});
	expect(created.ok()).toBe(true);

	await page.goto(`/projects/${projectId}/configuration`);
	const status = page.getByRole("region", { name: "Status da obra" });
	await expect(status.getByText("Em andamento")).toBeVisible();
	await status.getByRole("button", { name: "Entregar obra" }).click();

	const dialog = page.getByRole("alertdialog", {
		name: `Entregar “${PROJECT_NAME}”?`,
	});
	const deliver = dialog.getByRole("button", { name: "Entregar obra" });
	await expect(deliver).toBeDisabled();
	await dialog
		.getByRole("checkbox", {
			name: "Entendi que a obra não poderá ser reaberta.",
		})
		.click();
	await deliver.click();

	await expect(dialog).toBeHidden();
	await expect(
		page.getByText(`Obra “${PROJECT_NAME}” entregue.`),
	).toBeVisible();

	await page.reload();
	await expect(
		status.getByText(
			new RegExp(`^Entregue em \\d{2}/\\d{2}/\\d{4} por ${ADMIN_NAME}\\.`),
		),
	).toBeVisible();
	await expect(
		status.getByRole("button", { name: "Entregar obra" }),
	).toHaveCount(0);
	const details = page.getByRole("region", { name: "Dados da obra" });
	await expect(
		details.getByText(
			"A obra foi entregue: o nome e a reserva não podem mais ser alterados.",
		),
	).toBeVisible();
	await expect(details.getByRole("button", { name: "Renomear" })).toHaveCount(
		0,
	);
});
