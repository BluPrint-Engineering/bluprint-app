import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";

const PROJECT = "Residencial Araucária";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

test("Pessoas sends a general invitation from P6 and can cancel and undo it (#522)", async ({
	page,
}) => {
	const { admin } = await createOrganization();
	const email = `projetos-${randomUUID()}@e2e.test`;
	await signInAs(page, admin);
	const created = await page.request.post("/api/projects", {
		data: { id: randomUUID(), name: PROJECT, units: 10 },
	});
	expect(created.ok()).toBe(true);
	await page.getByRole("link", { name: "Pessoas" }).click();
	const empty = page
		.getByRole("status")
		.filter({ hasText: "Só você por aqui" });
	await expect(empty).toBeVisible();
	await empty.getByRole("button", { name: "Adicionar pessoas" }).click();
	const form = page.getByRole("dialog", { name: "Adicionar pessoas" });
	const project = form.getByRole("checkbox", { name: PROJECT });
	await expect(project).toBeVisible();
	await expect(project).not.toBeChecked();
	await form.getByRole("combobox", { name: "Pessoas" }).fill(email);
	await form.getByRole("option", { name: `Convidar ${email}` }).click();
	await form.getByRole("button", { name: "Adicionar 1 pessoa" }).click();

	const invitations = page.getByRole("region", { name: "Convites" });
	const row = invitations.getByRole("listitem").filter({ hasText: email });
	const menu = row.getByRole("button", {
		name: `Ações do convite de ${email}`,
	});
	await expect(page.getByText("1 convite enviado")).toBeVisible();
	await expect(empty).toHaveCount(0);
	await expect(row).toContainText("Vence em 7 dias");
	await expect(
		page.getByRole("region", { name: "Na construtora" }).getByRole("listitem"),
	).toHaveCount(1);

	await menu.click();
	await page.getByRole("menuitem", { name: "Cancelar convite" }).click();
	await expect(page.getByText("Convite cancelado")).toBeVisible();
	await expect(invitations).toHaveCount(0);
	await expect(empty).toBeVisible();
	await page.getByRole("button", { name: "Desfazer" }).click();
	await expect(row).toContainText("Vence em 7 dias");
	await expect(empty).toHaveCount(0);
	await page.reload();
	await expect(row).toBeVisible();
});
