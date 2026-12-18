import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { addPerson, createOrganization, signInAs } from "../accounts";
import { createPin } from "../pins/createPin";
import { savePlan } from "../plans/savePlan";
import { SEED_PASSWORD } from "../seed-account";
import { createUnit } from "../structure/createUnit";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

async function expectLoadedPhoto(
	scope: Locator,
	src: string,
	initials: string,
) {
	const img = scope.locator(`img[src="${src}"]`);
	await expect
		.poll(() =>
			img.evaluate((element) => {
				const image = element as {
					naturalWidth?: number;
					classList: { contains(token: string): boolean };
				};
				return (
					(image.naturalWidth ?? 0) > 0 &&
					!image.classList.contains("opacity-0")
				);
			}),
		)
		.toBe(true);
	await expect(scope.getByText(initials, { exact: true })).toHaveCount(0);
}

async function savePhoto(page: Page, name: string): Promise<string> {
	const bytes = await readFile(
		new URL(
			"../../api/test/fixtures/profile-photos/photo-256.jpg",
			import.meta.url,
		),
	);
	const asked = await page.request.post("/api/me/photo-uploads");
	expect(asked.ok()).toBe(true);
	const upload: unknown = await asked.json();
	if (
		typeof upload !== "object" ||
		upload === null ||
		!("uploadUrl" in upload) ||
		typeof upload.uploadUrl !== "string"
	) {
		throw new Error("The profile photo upload link is missing");
	}
	const put = await page.request.put(upload.uploadUrl, {
		headers: { "content-type": "image/jpeg" },
		data: bytes,
	});
	expect(put.ok(), `storage refused the profile photo (${put.status()})`).toBe(
		true,
	);
	const saved = await page.request.patch("/api/me/profile", {
		data: { name, photo: "uploaded" },
	});
	expect(saved.ok()).toBe(true);
	const profile: unknown = await saved.json();
	if (
		typeof profile !== "object" ||
		profile === null ||
		!("image" in profile) ||
		typeof profile.image !== "string"
	) {
		throw new Error("The saved profile has no photo address");
	}
	return profile.image;
}

test("another person on the project sees the profile photo on the faces and the team (#593)", async ({
	page,
	browser,
}) => {
	const { organizationId, admin } = await createOrganization({
		adminName: "Ana Admin",
	});
	const rafael = await addPerson(organizationId, {
		name: "Rafael Souza",
		role: "manager",
	});
	await signInAs(page, admin);
	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Residencial Aurora", units: 10 },
	});
	expect(created.ok()).toBe(true);
	const joined = await page.request.put(
		`/api/projects/${projectId}/team/${rafael.userId}`,
		{ data: { role: "manager" } },
	);
	expect(joined.ok()).toBe(true);

	const person = await browser.newContext();
	const personPage = await person.newPage();
	await signInAs(personPage, rafael);
	const image = await savePhoto(personPage, rafael.name);
	await person.close();

	await page.goto(`/projects/${projectId}`);
	const faces = page.getByRole("link", { name: "Equipe: 2 pessoas" });
	await expectLoadedPhoto(faces, image, "RS");

	await faces.click();
	const row = page
		.getByRole("region", { name: "Na obra" })
		.getByRole("listitem")
		.filter({ hasText: "Rafael Souza" });
	await expectLoadedPhoto(row, image, "RS");
});

test("a deleted author's pin comment shows Ex-integrante and the grey circle (#593)", async ({
	page,
	browser,
}) => {
	const { organizationId, admin } = await createOrganization({
		adminName: "Ana Admin",
	});
	const paula = await addPerson(organizationId, {
		name: "Paula Rocha",
		role: "assistant",
	});
	await signInAs(page, admin);
	const { projectId, unitId, discipline } = await createUnit(
		page.request,
		"904",
	);
	const joined = await page.request.put(
		`/api/projects/${projectId}/team/${paula.userId}`,
		{ data: { role: "assistant" } },
	);
	expect(joined.ok()).toBe(true);
	const plumbing = discipline("base", "Hidráulica");
	const plan = await savePlan(page.request, {
		projectId,
		locationIds: [unitId],
		disciplineId: plumbing.id,
		name: "Hidráulica 904",
	});
	const pin = await createPin(page.request, {
		projectId,
		planId: plan.id,
		title: "Registro do chuveiro pingando",
		x: 0.42,
		y: 0.3,
	});

	const person = await browser.newContext();
	const personPage = await person.newPage();
	await signInAs(personPage, paula);
	const commented = await personPage.request.post(
		`/api/projects/${projectId}/pins/${pin.id}/comments`,
		{ data: { text: "Rejunte refeito" } },
	);
	expect(commented.ok()).toBe(true);
	const deleted = await personPage.request.post("/api/me/deletion", {
		data: { password: SEED_PASSWORD },
	});
	expect(deleted.status()).toBe(204);
	await person.close();

	await page.goto(`/projects/${projectId}/locations/${unitId}?plan=${plan.id}`);
	await page.getByRole("radio", { name: /Todos/ }).click();
	await page
		.getByRole("button", { name: /Registro do chuveiro pingando/ })
		.click();
	const row = page
		.getByRole("region", { name: "Pin 1" })
		.getByRole("list", { name: "Histórico" })
		.getByRole("listitem")
		.filter({ hasText: "Rejunte refeito" });
	await expect(row).toContainText("Ex-integrante");
	await expect(row.getByTestId("deleted-account")).toBeVisible();
});
