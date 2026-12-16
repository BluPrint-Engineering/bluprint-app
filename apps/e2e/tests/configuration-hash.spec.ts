import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { createOrganization, signInAs } from "../accounts";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

test("opening configuration#tipologias shows Tipologias", async ({ page }) => {
	const { admin } = await createOrganization();
	await signInAs(page, admin);

	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Hash building", units: 20 },
	});
	expect(created.ok()).toBe(true);

	await page.goto(`/projects/${projectId}/configuration#tipologias`);
	await expect(page).toHaveURL(/#tipologias$/);
	await expect(
		page.getByRole("heading", { name: "Tipologias", exact: true }),
	).toBeInViewport();
});
