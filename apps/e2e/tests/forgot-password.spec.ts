import { expect, type Page, test } from "@playwright/test";
import { type Account, createAccount, signInAs } from "../accounts";
import { WEB_BASE_URL } from "../env";
import { clearMailbox, linkIn, waitForMessage } from "../mailbox";
import { SEED_PASSWORD } from "../seed-account";

const NEW_PASSWORD = "telhado-verde-sobre-laje-88";

test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ retries: 0 });

let account: Account;

test.beforeEach(async () => {
	account = await createAccount();
});

test.afterEach(async () => {
	await clearMailbox(account.email);
});

async function requestLink(page: Page) {
	await page.getByLabel("E-mail").fill(account.email);
	await page.getByRole("button", { name: "Enviar link" }).click();
	await expect(page.getByText("Confira seu e-mail")).toBeVisible();
	await expect(
		page.getByText(
			`Se houver uma conta com ${account.email}, o link chega em alguns minutos.`,
		),
	).toBeVisible();
}

async function emailedLink(): Promise<string> {
	const link = linkIn(await waitForMessage(account.email));
	expect(link.startsWith(`${WEB_BASE_URL}/reset-password/`)).toBe(true);
	return link;
}

async function saveNewPassword(page: Page) {
	await page.getByLabel("Senha nova").fill(NEW_PASSWORD);
	await page.getByLabel("Confirmar senha").fill(NEW_PASSWORD);
	await page.getByRole("button", { name: "Salvar" }).click();
}

async function signIn(page: Page, password: string) {
	await page.getByLabel("E-mail").fill(account.email);
	await page.getByLabel("Senha", { exact: true }).fill(password);
	await page.getByRole("button", { name: "Entrar" }).click();
}

test("asks for a link, saves a new password from the e-mail and signs in with it", async ({
	page,
}) => {
	await page.goto("/login");
	await page.getByRole("link", { name: "Esqueci minha senha" }).click();
	await expect(page).toHaveURL("/forgot-password");

	await requestLink(page);

	const link = await emailedLink();
	await page.goto(link);
	await saveNewPassword(page);
	await expect(page).toHaveURL("/login?reset=done");
	await expect(page.getByText("Senha nova salva")).toBeVisible();

	await signIn(page, SEED_PASSWORD);
	await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();

	await signIn(page, NEW_PASSWORD);
	await expect(page).toHaveURL("/projects");

	await page.goto(link);
	await saveNewPassword(page);
	await expect(page.getByText("Este link venceu")).toBeVisible();
	await page.getByRole("link", { name: "Pedir outro link" }).click();
	await expect(page).toHaveURL("/forgot-password");
});

test("saving a new password while signed in ends the session and opens Entrar", async ({
	page,
}) => {
	await signInAs(page, account);

	await page.goto("/forgot-password");
	await requestLink(page);
	await page.goto(await emailedLink());
	await saveNewPassword(page);

	await expect(page).toHaveURL("/login?reset=done");
	await expect(page.getByText("Senha nova salva")).toBeVisible();
	const session = await page.request.get("/api/auth/get-session");
	expect(await session.json()).toBeNull();
});
