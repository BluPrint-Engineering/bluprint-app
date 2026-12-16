import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

async function openConfigurationOfANewProject(page: Page) {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Bruno Teste");
	await page.getByLabel("E-mail").fill(`empresas-${randomUUID()}@e2e.test`);
	await page.getByLabel("Senha", { exact: true }).fill("tres-lajes-e-um-prumo");
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");

	await page.goto("/projects/new");
	await page.getByLabel("Nome da obra").fill("Residencial Aurora");
	await page.getByLabel("Unidades reservadas").fill("10");
	await page.getByRole("button", { name: "Criar obra" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/configuration$/);
}

test("registers a contractor with a discipline, deactivates it after the confirmation and reactivates it", async ({
	page,
}) => {
	await openConfigurationOfANewProject(page);
	const line = page.getByRole("region", { name: "Empresas da obra" });
	await expect(line.getByText("Nenhuma empresa cadastrada.")).toBeVisible();
	await line.getByRole("link", { name: "Abrir empresas" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/contractors$/);
	const ativas = page.getByRole("region", { name: "Ativas" });
	await expect(ativas.getByText("Nenhuma empresa ativa.")).toBeVisible();

	await page.getByRole("button", { name: "Nova empresa" }).click();
	const form = page.getByRole("dialog", { name: "Nova empresa" });
	await form.getByRole("textbox", { name: "Nome" }).fill("Luz Forte Elétrica");
	await form.getByRole("checkbox", { name: "Elétrica" }).click();
	await form.getByRole("button", { name: "Salvar" }).click();

	await expect(
		page.getByText("Luz Forte Elétrica entrou na obra."),
	).toBeVisible();
	const row = ativas.getByRole("button", { name: /^Luz Forte Elétrica/ });
	await expect(row).toContainText("Elétrica");
	await expect(row).toContainText("nenhum pendente");

	await page
		.getByRole("button", { name: "Ações de Luz Forte Elétrica" })
		.click();
	await page.getByRole("menuitem", { name: "Desativar" }).click();
	const confirmation = page.getByRole("alertdialog", {
		name: "Desativar Luz Forte Elétrica?",
	});
	await expect(
		confirmation.getByText("Sai da lista de pin novo."),
	).toBeVisible();
	await confirmation.getByRole("button", { name: "Desativar" }).click();

	await expect(page.getByText("Luz Forte Elétrica desativada.")).toBeVisible();
	const desativadas = page.getByRole("region", { name: "Desativadas" });
	await expect(
		desativadas.getByRole("button", { name: /^Luz Forte Elétrica/ }),
	).toBeVisible();
	await expect(ativas.getByText("Nenhuma empresa ativa.")).toBeVisible();

	await page
		.getByRole("button", { name: "Ações de Luz Forte Elétrica" })
		.click();
	await page.getByRole("menuitem", { name: "Reativar" }).click();

	await expect(
		page.getByText("Luz Forte Elétrica voltou para a lista de pin novo."),
	).toBeVisible();
	await expect(
		ativas.getByRole("button", { name: /^Luz Forte Elétrica/ }),
	).toBeVisible();
	await expect(page.getByRole("alertdialog")).toHaveCount(0);
	await expect(desativadas).toHaveCount(0);
	await page.reload();
	await expect(
		ativas.getByRole("button", { name: /^Luz Forte Elétrica/ }),
	).toContainText("Elétrica");
});
