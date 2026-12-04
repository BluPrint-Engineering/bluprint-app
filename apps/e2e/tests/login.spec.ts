import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, SEED_PASSWORD } from "../seed-account";

test.describe("signed out", () => {
	test.use({ storageState: { cookies: [], origins: [] } });
	test.use({
		extraHTTPHeaders: {
			"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
		},
	});
	test.describe.configure({ retries: 0 });

	test("logs in through the screen and gets a real session", async ({
		page,
	}) => {
		await page.goto("/login");

		await page.getByLabel("E-mail").fill(ADMIN_EMAIL);
		await page.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
		await page.getByRole("button", { name: "Entrar" }).click();

		await expect(page).toHaveURL("/projects");
		await expect(
			page.getByRole("list", { name: "Obras" }).getByRole("listitem"),
		).toHaveCount(12);

		const cookies = await page.context().cookies();
		const sessionCookie = cookies.find(
			(cookie) => cookie.name === "better-auth.session_token",
		);
		expect(sessionCookie?.httpOnly).toBe(true);

		const session = await page.request.get("/api/auth/get-session");
		expect((await session.json()).user.email).toBe(ADMIN_EMAIL);

		await page.reload();
		await expect(page).toHaveURL("/projects");
		const reloaded = await page.request.get("/api/auth/get-session");
		expect((await reloaded.json()).user.email).toBe(ADMIN_EMAIL);
	});
});
