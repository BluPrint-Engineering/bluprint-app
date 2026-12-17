import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { addPerson, createOrganization, signInAs } from "../accounts";
import { waitForMessage } from "../mailbox";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

const PROJECT = "Residencial Aurora";

async function signInAsProjectManager(page: Page) {
	const { organizationId, admin } = await createOrganization({
		adminName: "Ana Admin",
	});
	const manager = await addPerson(organizationId, {
		name: "Rafael Souza",
		role: "manager",
	});
	await signInAs(page, admin);
	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: PROJECT, units: 10 },
	});
	expect(created.ok()).toBe(true);
	const added = await page.request.post("/api/organization/team-additions", {
		data: {
			people: [{ userId: manager.userId, role: "manager" }],
			projectIds: [projectId],
		},
	});
	expect(added.ok()).toBe(true);
	await page.context().clearCookies();
	await signInAs(page, manager);
	return projectId;
}

test("the manager invites an outside e-mail to a project, the invite shows on the Equipe and the e-mail names the project", async ({
	page,
}) => {
	const projectId = await signInAsProjectManager(page);
	const email = `${randomUUID()}@e2e.test`;

	await page.goto(`/projects/${projectId}/team`);
	await page.getByRole("button", { name: "Adicionar pessoas" }).click();
	const form = page.getByRole("dialog", { name: "Adicionar pessoas" });
	await form.getByRole("combobox", { name: "Pessoas" }).fill(email);
	await form.getByRole("option", { name: `Convidar ${email}` }).click();
	await expect(form.getByRole("checkbox", { name: PROJECT })).toBeChecked();
	await form.getByRole("button", { name: "Adicionar 1 pessoa" }).click();

	await expect(page.getByText("1 convite enviado")).toBeVisible();
	await expect(form).toBeHidden();
	const invite = page
		.getByRole("region", { name: "Convites" })
		.getByRole("listitem");
	await expect(invite).toHaveCount(1);
	await expect(invite).toContainText(email);
	await expect(invite).toContainText("Assistente");
	await expect(invite).toContainText("Vence em 7 dias");
	expect((await waitForMessage(email)).text).toContain(PROJECT);
});
