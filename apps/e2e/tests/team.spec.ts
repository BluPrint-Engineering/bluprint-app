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

async function openHomeOfAStaffedProject(page: Page) {
	const { organizationId, admin } = await createOrganization({
		adminName: "Ana Admin",
	});
	const staff = await Promise.all(
		(
			[
				{ name: "Rafael Souza", role: "manager" },
				{ name: "Paula Rocha", role: "assistant" },
				{ name: "Tiago Almeida", role: "assistant" },
			] as const
		).map(async (person) => ({
			...person,
			account: await addPerson(organizationId, person),
		})),
	);
	await signInAs(page, admin);

	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Residencial Aurora", units: 10 },
	});
	expect(created.ok()).toBe(true);
	for (const { account, role } of staff) {
		const joined = await page.request.put(
			`/api/projects/${projectId}/team/${account.userId}`,
			{ data: { role } },
		);
		expect(joined.ok()).toBe(true);
	}

	await page.goto(`/projects/${projectId}`);
	const tiago = staff.find(({ name }) => name === "Tiago Almeida");
	if (!tiago) throw new Error("Tiago Almeida is not on the staff");
	return { projectId, tiagoId: tiago.account.userId };
}

test("the admin opens the team from the project home, changes a role, removes someone and undoes it", async ({
	page,
}) => {
	const { projectId, tiagoId } = await openHomeOfAStaffedProject(page);

	await page.getByRole("link", { name: "Equipe: 4 pessoas" }).click();
	await expect(page).toHaveURL(`/projects/${projectId}/team`);
	const onProject = page.getByRole("region", { name: "Na obra" });
	const row = (name: string) =>
		onProject.getByRole("listitem").filter({ hasText: name });
	await expect(onProject.getByRole("listitem")).toHaveText([
		/Rafael Souza\s*Gerente/,
		/Paula Rocha\s*Assistente/,
		/Tiago Almeida\s*Assistente/,
		/Ana Admin\s*Você\s*Admin · todas as obras/,
	]);

	await page.getByRole("button", { name: "Ações de Paula Rocha" }).click();
	await expect(
		page.getByRole("menuitemradio", { name: "Assistente" }),
	).toBeChecked();
	await page.getByRole("menuitemradio", { name: "Gerente" }).click();
	await expect(
		page.getByText("Paula agora é Gerente nesta obra"),
	).toBeVisible();
	await page.reload();
	await expect(row("Paula Rocha")).toContainText("Gerente");

	await page.getByRole("button", { name: "Ações de Tiago Almeida" }).click();
	await page.getByRole("menuitem", { name: "Remover da obra" }).click();
	await expect(page.getByText("Tiago saiu da obra")).toBeVisible();
	await expect(row("Tiago Almeida")).toHaveCount(0);
	const restored = page.waitForResponse(
		(response) =>
			response.request().method() === "PUT" &&
			response.url().endsWith(`/team/${tiagoId}`),
	);
	await page.getByRole("button", { name: "Desfazer" }).click();
	expect((await restored).ok()).toBe(true);
	await expect(row("Tiago Almeida")).toContainText("Assistente");

	await page.reload();
	await expect(onProject.getByRole("listitem")).toHaveText([
		/Paula Rocha\s*Gerente/,
		/Rafael Souza\s*Gerente/,
		/Tiago Almeida\s*Assistente/,
		/Ana Admin\s*Você\s*Admin · todas as obras/,
	]);
});
