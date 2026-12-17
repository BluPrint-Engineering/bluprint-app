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

async function signOut(page: Page, name: string) {
	await page.getByRole("button", { name: `Conta de ${name}` }).click();
	await page.getByRole("menuitem", { name: "Sair" }).click();
	await expect(page).toHaveURL("/login");
}

async function createProject(page: Page, name: string) {
	const id = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id, name, units: 20 },
	});
	expect(created.ok()).toBe(true);
	return id;
}

async function addToProject(page: Page, userId: string, projectId: string) {
	const added = await page.request.post("/api/organization/team-additions", {
		data: {
			people: [{ userId, role: "assistant" }],
			projectIds: [projectId],
		},
	});
	expect(added.ok()).toBe(true);
}

test("sees the new project first, then loses the badge and notice after opening it", async ({
	page,
}) => {
	const { organizationId, admin } = await createOrganization({
		adminName: "Rafael Souza",
	});
	const person = await addPerson(organizationId, {
		name: "Elisa Nunes",
		role: "assistant",
	});

	await signInAs(page, admin);
	const olderId = await createProject(page, "Casa do Lago");
	const newerId = await createProject(page, "Residencial Aurora");
	await addToProject(page, person.userId, olderId);
	await signOut(page, "Rafael Souza");

	await signInAs(page, person);
	expect((await page.request.get(`/api/projects/${olderId}`)).ok()).toBe(true);
	await signOut(page, "Elisa Nunes");

	await signInAs(page, admin);
	await addToProject(page, person.userId, newerId);
	await signOut(page, "Rafael Souza");

	await signInAs(page, person);
	const cards = page.getByRole("list", { name: "Obras" }).getByRole("listitem");
	await expect(cards).toHaveCount(2);
	await expect(cards.first()).toContainText("Residencial Aurora");
	await expect(cards.first()).toContainText("Nova");
	await expect(cards.nth(1)).toContainText("Casa do Lago");
	await expect(cards.nth(1).getByText("Nova")).toHaveCount(0);
	const notice = page.getByRole("status");
	await expect(notice).toContainText(
		"Rafael Souza adicionou você à Residencial Aurora",
	);
	const search = page.getByRole("textbox", { name: "Buscar obra pelo nome" });
	const noticeBox = await notice.boundingBox();
	const searchBox = await search.boundingBox();
	expect(noticeBox).not.toBeNull();
	expect(searchBox).not.toBeNull();
	expect((noticeBox?.y ?? 0) < (searchBox?.y ?? 0)).toBe(true);

	await cards.first().getByRole("link").click();
	await expect(page).toHaveURL(new RegExp(`/projects/${newerId}`));
	await page.goBack();
	await expect(page).toHaveURL("/projects");
	await expect(cards).toHaveCount(2);
	await expect(page.getByText("Nova")).toHaveCount(0);
	await expect(page.getByRole("status")).toHaveCount(0);
});
