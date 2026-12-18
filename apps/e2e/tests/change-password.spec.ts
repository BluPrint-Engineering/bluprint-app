import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createAccount, signInAs } from "../accounts";
import { SEED_PASSWORD } from "../seed-account";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

test("changes password and signs other devices out (#591)", async ({
	page,
	browser,
	baseURL,
}) => {
	const account = await createAccount();
	const other = await browser.newContext({ baseURL });
	try {
		const otherPage = await other.newPage();
		await signInAs(page, account);
		await signInAs(otherPage, account);
		await page.goto("/profile");
		await page.getByRole("link", { name: "Trocar senha" }).click();
		await page.getByLabel("Senha atual").fill(SEED_PASSWORD);
		await page
			.getByLabel("Nova senha")
			.fill("azulejos e janelas no canteiro 2026");
		await page
			.getByLabel("Confirmar senha")
			.fill("azulejos e janelas no canteiro 2026");
		await page.getByRole("button", { name: "Salvar senha" }).click();
		await expect(
			page.getByText("Senha trocada. Os outros aparelhos saíram da conta."),
		).toBeVisible();
		await expect(page).toHaveURL("/profile");
		const cookies = await other.cookies();
		await other.clearCookies();
		await other.addCookies(
			cookies.filter(
				(cookie) => !cookie.name.startsWith("better-auth.session_data"),
			),
		);
		await otherPage.goto("/profile");
		await expect(otherPage).toHaveURL(/\/login/);
		await otherPage.getByLabel("E-mail").fill(account.email);
		await otherPage.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
		await otherPage.getByRole("button", { name: "Entrar" }).click();
		await expect(
			otherPage.getByText("E-mail ou senha incorretos."),
		).toBeVisible();
		await otherPage
			.getByLabel("Senha", { exact: true })
			.fill("azulejos e janelas no canteiro 2026");
		await otherPage.getByRole("button", { name: "Entrar" }).click();
		await expect(otherPage).toHaveURL("/profile");
	} finally {
		await other.close();
	}
});
