import { expect, test } from "@playwright/test";
import { createAccount, signInAs } from "../accounts";

test.use({ storageState: { cookies: [], origins: [] } });

test("changes the own name from Meu perfil and sees it on top, also after a reload (#588)", async ({
	page,
}) => {
	const account = await createAccount();
	await signInAs(page, account);

	await page.getByRole("button", { name: `Conta de ${account.name}` }).click();
	await page.getByRole("menuitem", { name: "Meu perfil" }).click();

	await expect(page).toHaveURL("/profile");
	await expect(page.getByRole("heading", { name: "Meu perfil" })).toBeVisible();
	await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue(
		account.email,
	);
	const save = page.getByRole("button", { name: "Salvar" });
	await expect(save).toBeDisabled();

	const name = page.getByRole("textbox", { name: "Nome" });
	await name.fill(`  ${account.name}  `);
	await expect(save).toBeDisabled();
	await name.fill("Marina Prado Souza");
	await save.click();

	await expect(page.getByText("Perfil salvo.")).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Conta de Marina Prado Souza" }),
	).toBeVisible();

	await page.reload();
	await expect(name).toHaveValue("Marina Prado Souza");
	await expect(
		page.getByRole("button", { name: "Conta de Marina Prado Souza" }),
	).toBeVisible();
});

test("asks before leaving Meu perfil with a name not saved (#588)", async ({
	page,
}) => {
	const account = await createAccount();
	await signInAs(page, account);
	await page.goto("/profile");

	await page.getByRole("textbox", { name: "Nome" }).fill("Outro Nome");
	await page.getByRole("link", { name: "Obras", exact: true }).click();
	await expect(page.getByText("Sair sem salvar?")).toBeVisible();
	await page.getByRole("button", { name: "Continuar editando" }).click();
	await expect(page).toHaveURL("/profile");
	await expect(page.getByRole("textbox", { name: "Nome" })).toHaveValue(
		"Outro Nome",
	);

	await page.getByRole("link", { name: "Obras", exact: true }).click();
	await page.getByRole("button", { name: "Sair sem salvar" }).click();
	await expect(page).toHaveURL("/projects");
});
