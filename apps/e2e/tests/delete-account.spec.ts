import { expect, test } from "@playwright/test";
import { createAccount, createOrganization, signInAs } from "../accounts";
import { SEED_PASSWORD } from "../seed-account";

test.use({ storageState: { cookies: [], origins: [] } });

test("deletes the account after correcting the password (#592)", async ({
	page,
}) => {
	const account = await createAccount();
	await signInAs(page, account);
	await page.goto("/profile");
	await page.getByRole("button", { name: "Excluir minha conta" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(
		dialog.getByText("Nos pins e comentários, seu nome vira Ex-integrante."),
	).toBeVisible();
	const confirm = dialog.getByRole("button", { name: "Excluir conta" });
	await expect(confirm).toBeDisabled();
	await dialog.getByLabel("Sua senha").fill("senha-errada");
	await confirm.click();
	await expect(dialog.getByText("Senha incorreta.")).toBeVisible();
	await dialog.getByLabel("Sua senha").fill(SEED_PASSWORD);
	await confirm.click();
	await expect(page).toHaveURL("/login");
	await page.getByLabel("E-mail").fill(account.email);
	await page.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
	await page.getByRole("button", { name: "Entrar" }).click();
	await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
});

test("directs the only admin to Pessoas (#592)", async ({ page }) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);
	const people = page.waitForResponse(
		(response) =>
			response.url().endsWith("/api/organization/people") && response.ok(),
	);
	await page.goto("/profile");
	await people;
	await page.getByRole("button", { name: "Excluir minha conta" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(dialog.getByText("Você é o único admin")).toBeVisible();
	await dialog.getByRole("button", { name: "Ir para Pessoas" }).click();
	await expect(page).toHaveURL("/people");
});
