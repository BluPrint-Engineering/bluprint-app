import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { addPerson, createOrganization, signInAs } from "../accounts";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

async function createProject(page: Page, name: string) {
	const id = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id, name, units: 10 },
	});
	expect(created.ok()).toBe(true);
	return id;
}

async function expectTeam(page: Page, projectId: string) {
	await page.goto(`/projects/${projectId}/team`);
	await expect(
		page.getByRole("region", { name: "Na obra" }).getByRole("listitem"),
	).toHaveText([
		/Rafael Souza\s*Gerente/,
		/Paula Rocha\s*Assistente/,
		/Ana Admin\s*Você\s*Admin · todas as obras/,
	]);
}

test("the admin adds two people to two projects from the Equipe, and both appear on each project's team", async ({
	page,
}) => {
	const { organizationId, admin } = await createOrganization({
		adminName: "Ana Admin",
	});
	await addPerson(organizationId, { name: "Rafael Souza", role: "manager" });
	await addPerson(organizationId, { name: "Paula Rocha", role: "assistant" });
	await signInAs(page, admin);
	const aurora = await createProject(page, "Residencial Aurora");
	const lagoSul = await createProject(page, "Edifício Lago Sul");

	await page.goto(`/projects/${aurora}/team`);
	await page.getByRole("button", { name: "Adicionar pessoas" }).click();
	const form = page.getByRole("dialog", { name: "Adicionar pessoas" });
	const people = form.getByRole("combobox", { name: "Pessoas" });
	await people.fill("rafa");
	await form.getByRole("option", { name: /^Rafael Souza/ }).click();
	await people.fill("paula");
	await form.getByRole("option", { name: /^Paula Rocha/ }).click();
	await expect(
		form.getByRole("checkbox", { name: "Residencial Aurora" }),
	).toBeChecked();
	await form.getByRole("checkbox", { name: "Edifício Lago Sul" }).click();
	await form.getByRole("button", { name: "Adicionar 2 pessoas" }).click();

	await expect(page.getByText("2 pessoas adicionadas")).toBeVisible();
	await expect(form).toBeHidden();
	await expect(
		page.getByRole("region", { name: "Na obra" }).getByRole("listitem"),
	).toHaveCount(3);
	await expectTeam(page, aurora);
	await expectTeam(page, lagoSul);
});
