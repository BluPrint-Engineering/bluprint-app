import { randomUUID } from "node:crypto";
import {
	type APIRequestContext,
	expect,
	type Page,
	test,
} from "@playwright/test";
import { createAccount, createOrganization } from "../accounts";
import { WEB_BASE_URL } from "../env";
import { clearMailbox, linkIn, waitForMessage } from "../mailbox";
import { SEED_PASSWORD } from "../seed-account";

const ORG = "Construtora Teste";
const PROJECTS = ["Residencial Jacarandá", "Edifício Pôr do Sol"];
const NEW_PASSWORD = "telha-de-ceramica-com-arvores-na-laje-78";

test.use({ storageState: { cookies: [], origins: [] } });

async function sendInvite(request: APIRequestContext, email: string) {
	const { admin } = await createOrganization({ adminName: "Rafael Souza" });
	const signedIn = await request.post("/api/auth/sign-in/email", {
		headers: { Origin: WEB_BASE_URL },
		data: { email: admin.email, password: SEED_PASSWORD },
	});
	expect(signedIn.ok(), "admin has a session").toBe(true);

	const projectIds = [];
	for (const name of PROJECTS) {
		const id = randomUUID();
		const project = await request.post("/api/projects", {
			data: { id, name, units: 20 },
		});
		expect(project.ok(), `created ${name}`).toBe(true);
		projectIds.push(id);
	}
	const sent = await request.post("/api/invitations", {
		data: { invitations: [{ email, role: "assistant" }], projectIds },
	});
	expect(sent.ok(), "invitation issued").toBe(true);
	expect(await sent.json()).toMatchObject({
		results: [{ outcome: "invited", sent: true }],
	});

	const link = linkIn(await waitForMessage(email));
	expect(
		link.startsWith(`${WEB_BASE_URL}/invite/`),
		"Mailpit received the link on the web origin",
	).toBe(true);
	return link;
}

async function expectArrival(page: Page) {
	await expect(page).toHaveURL("/projects");
	await expect(page.getByText(`Você entrou na ${ORG}`)).toBeVisible();
	for (const name of PROJECTS) {
		await expect(
			page.getByRole("link", { name: new RegExp(name) }),
		).toBeVisible();
	}
}

async function expectLinkReplaced(page: Page) {
	await page.goBack();
	await expect(page).toHaveURL("/forgot-password");
	await page.goForward();
	await expect(page).toHaveURL("/projects");
}

test("#87 creates the account and enters the invited projects from a Mailpit link", async ({
	page,
	request,
}) => {
	const email = `convite-${randomUUID()}@e2e.test`;
	try {
		const link = await sendInvite(request, email);
		const apiUrls: string[] = [];
		page.on("request", (entry) => {
			if (new URL(entry.url()).pathname.startsWith("/api/"))
				apiUrls.push(entry.url());
		});
		await page.goto("/forgot-password");
		await page.goto(link);
		const lockedEmail = page.getByLabel("E-mail");
		await expect(lockedEmail).toHaveValue(email);
		await expect(lockedEmail).not.toBeEditable();
		await page.getByLabel("Nome completo").fill("Marina Dias");
		await page.getByLabel("Senha", { exact: true }).fill(NEW_PASSWORD);
		await page.getByLabel("Confirmar senha").fill(NEW_PASSWORD);
		await page
			.getByRole("checkbox", { name: /Aceito os termos de uso/ })
			.check();
		await page.getByRole("button", { name: "Criar conta e entrar" }).click();
		await expectArrival(page);
		await expectLinkReplaced(page);
		const token = link.split("/").at(-1);
		expect(
			Boolean(token) &&
				apiUrls.length > 0 &&
				apiUrls.every((url) => !url.includes(String(token))),
		).toBe(true);
	} finally {
		await clearMailbox(email);
	}
});

test("#87 signs in the existing account, accepts the invitation and refuses reuse", async ({
	page,
	request,
}) => {
	const account = await createAccount();
	try {
		const link = await sendInvite(request, account.email);
		await page.goto("/forgot-password");
		await page.goto(link);
		await expect(page.getByLabel("E-mail")).toHaveValue(account.email);
		await expect(page.getByLabel("E-mail")).not.toBeEditable();
		await page.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
		await page.getByRole("button", { name: "Entrar" }).click();
		await expect(
			page.getByRole("heading", { name: "Aceitar o convite?" }),
		).toBeVisible();
		await page.getByRole("button", { name: "Aceitar e entrar" }).click();
		await expectArrival(page);
		await expectLinkReplaced(page);
		await page.goto(link);
		await expect(
			page.getByRole("heading", { name: "Este convite já foi usado" }),
		).toBeVisible();
	} finally {
		await clearMailbox(account.email);
	}
});
