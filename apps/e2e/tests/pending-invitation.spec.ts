import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import {
	type Account,
	createAccount,
	createOrganization,
	signInAs,
} from "../accounts";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

const PROJECT = "Residencial Aurora";

async function signOut(page: Page, name: string) {
	await page.getByRole("button", { name: `Conta de ${name}` }).click();
	await page.getByRole("menuitem", { name: "Sair" }).click();
	await expect(page).toHaveURL("/login");
}

async function invite(
	page: Page,
	invitee: Account,
): Promise<{ adminName: string; organizationName: string }> {
	const adminName = "Rafael Souza";
	const { admin } = await createOrganization({ adminName });
	await signInAs(page, admin);
	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: PROJECT, units: 8 },
	});
	expect(created.ok()).toBe(true);
	const sent = await page.request.post("/api/invitations", {
		data: {
			invitations: [{ email: invitee.email, role: "assistant" }],
			projectIds: [projectId],
		},
	});
	expect(sent.ok()).toBe(true);
	await signOut(page, adminName);
	await signInAs(page, invitee);
	return { adminName, organizationName: "Construtora Teste" };
}

test("sees the invitation card, accepts, and finds the project", async ({
	page,
}) => {
	const invitee = await createAccount();
	const { adminName, organizationName } = await invite(page, invitee);
	const card = page
		.getByRole("list", { name: "Convites" })
		.getByRole("listitem");
	await expect(card).toContainText(`${adminName} convidou você`);
	await expect(card).toContainText(organizationName);
	await expect(card).toContainText(PROJECT);
	await expect(page.getByText("Nenhuma obra ainda")).toHaveCount(0);
	const box = await card.boundingBox();
	expect(box).not.toBeNull();
	expect(box?.width ?? 0).toBeLessThanOrEqual(480);

	await page.getByRole("button", { name: "Aceitar" }).click();
	await expect(
		page.getByText(`Você entrou na ${organizationName}`),
	).toBeVisible();
	await expect(page.getByRole("list", { name: "Obras" })).toContainText(
		PROJECT,
	);
});

test("declines the invitation and sees the empty list", async ({ page }) => {
	const invitee = await createAccount();
	await invite(page, invitee);
	await page.getByRole("button", { name: "Recusar" }).click();
	await expect(
		page.getByRole("heading", { name: "Nenhuma obra ainda" }),
	).toBeVisible();
	await expect(
		page.getByText("Quando alguém convidar você, o convite aparece aqui."),
	).toBeVisible();
});
