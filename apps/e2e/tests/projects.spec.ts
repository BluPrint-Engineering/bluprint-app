import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { addPerson, createOrganization, signInAs } from "../accounts";
import {
	DESKTOP_RECENT_USE_ADMIN_EMAIL,
	PHONE_RECENT_USE_ADMIN_EMAIL,
	SEED_PASSWORD,
} from "../seed-account";

test.describe("project list", () => {
	test("on the phone, shows the first 12, then the rest as the list scrolls", async ({
		page,
		isMobile,
	}) => {
		test.skip(!isMobile, "the phone layout");

		await page.goto("/projects");

		const cards = page
			.getByRole("list", { name: "Obras" })
			.getByRole("listitem");
		await expect(cards).toHaveCount(12);
		await expect(
			page.getByRole("navigation", { name: "Páginas de obras" }),
		).toBeHidden();

		await cards.last().scrollIntoViewIfNeeded();

		await expect(cards).toHaveCount(14);
		await expect(page.getByText("Residencial Jardins")).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Carregar mais" }),
		).toBeHidden();
	});

	test("opening a project from the end of the list puts it first", async ({
		page,
		isMobile,
	}) => {
		await page.context().setExtraHTTPHeaders({
			"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
		});
		await page.context().clearCookies();
		await page.goto("/login");
		await page
			.getByLabel("E-mail")
			.fill(
				isMobile
					? PHONE_RECENT_USE_ADMIN_EMAIL
					: DESKTOP_RECENT_USE_ADMIN_EMAIL,
			);
		await page.getByLabel("Senha", { exact: true }).fill(SEED_PASSWORD);
		await page.getByRole("button", { name: "Entrar" }).click();
		await expect(page).toHaveURL("/projects");
		const cards = page
			.getByRole("list", { name: "Obras" })
			.getByRole("listitem");
		if (isMobile) {
			await cards.last().scrollIntoViewIfNeeded();
			await expect(cards).toHaveCount(14);
		} else {
			await page.getByRole("button", { name: "Página 2" }).click();
			await expect(page).toHaveURL("/projects?page=2");
			await expect(cards).toHaveCount(2);
		}
		const name = await cards.last().getByRole("heading").innerText();

		await cards.last().getByRole("link").click();
		const back = page.getByRole("link", { name: "Obras", exact: true });
		await expect(back).toBeVisible();
		await back.click();

		await expect(page).toHaveURL("/projects");
		await expect(cards.first()).toContainText(name);
		if (isMobile) {
			await page.getByRole("button", { name: "Filtros" }).click();
			await expect(
				page.getByRole("dialog", { name: "Filtros" }).getByRole("radio", {
					name: "Meu uso recente",
				}),
			).toBeChecked();
		} else {
			await expect(
				page.getByRole("button", { name: "Ordenar: Meu uso recente" }),
			).toBeVisible();
		}
	});
});

test.describe("project card", () => {
	test.use({ storageState: { cookies: [], origins: [] } });

	test("keeps the same height whether the name takes one line or more", async ({
		page,
	}) => {
		const names = [
			"Torre B",
			"Residencial Parque das Palmeiras Imperiais · Torre Norte · Bloco C · Fase de Acabamento e Entrega das Unidades",
		];
		const { organizationId, admin } = await createOrganization();
		const manager = await addPerson(organizationId, {
			name: "Gerente Teste",
			role: "manager",
		});
		await signInAs(page, admin);
		for (const name of names) {
			const id = randomUUID();
			const created = await page.request.post("/api/projects", {
				data: { id, name, units: 5 },
			});
			expect(created.ok()).toBe(true);
			const joined = await page.request.put(
				`/api/projects/${id}/team/${manager.userId}`,
				{ data: { role: "manager" } },
			);
			expect(joined.ok()).toBe(true);
		}
		await page.context().clearCookies();

		await signInAs(page, manager);

		const cards = page
			.getByRole("list", { name: "Obras" })
			.getByRole("listitem");
		await expect(cards).toHaveCount(names.length);
		for (const card of await cards.all()) {
			await expect(card).toContainText("Gerente de obra");
		}
		const heights = await cards
			.getByRole("link")
			.evaluateAll((links) =>
				links.map((link) => link.getBoundingClientRect().height),
			);
		expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
	});
});
