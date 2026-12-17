import { randomBytes } from "node:crypto";
import { expect, test } from "@playwright/test";
import { addPerson, createOrganization, signInAs } from "../accounts";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});
test.describe.configure({ retries: 0 });

test("makes one person admin and removes another from the organization", async ({
	page,
}) => {
	const { organizationId, admin } = await createOrganization();
	await addPerson(organizationId, { name: "Bruno Teixeira", role: "manager" });
	await addPerson(organizationId, { name: "Carla Mendes", role: "assistant" });
	await signInAs(page, admin);

	await page.getByRole("link", { name: "Pessoas" }).click();
	await expect(page).toHaveURL("/people");
	const list = page.getByRole("region", { name: "Na construtora" });
	await expect(list.getByRole("listitem")).toHaveCount(3);
	await expect(
		list.getByRole("listitem").filter({ hasText: "Você" }),
	).toContainText("Admin Teste");

	await list.getByRole("link", { name: /Bruno Teixeira/ }).click();
	await expect(
		page.getByRole("heading", { level: 1, name: "Bruno Teixeira" }),
	).toBeVisible();
	await page.getByRole("button", { name: "Tornar admin" }).click();
	const promotion = page.getByRole("alertdialog", {
		name: "Tornar Bruno Teixeira admin?",
	});
	await expect(promotion.getByText("Vê e muda todas as obras")).toBeVisible();
	await promotion.getByRole("button", { name: "Tornar admin" }).click();
	await expect(page.getByText("Bruno Teixeira agora é admin")).toBeVisible();
	await expect(page.getByRole("button", { name: "Tornar admin" })).toHaveCount(
		0,
	);
	await expect(
		page.getByRole("radiogroup", { name: "Papel padrão" }),
	).toHaveCount(0);

	await page.getByRole("link", { name: "Pessoas" }).click();
	await expect(
		list.getByRole("link", { name: /Bruno Teixeira/ }),
	).toContainText("Todas as obras");

	await list.getByRole("link", { name: /Carla Mendes/ }).click();
	await page.getByRole("button", { name: "Remover da construtora" }).click();
	const removal = page.getByRole("alertdialog", {
		name: "Remover Carla Mendes da construtora?",
	});
	await expect(removal.getByText("Não está em nenhuma obra")).toBeVisible();
	await removal.getByRole("button", { name: "Remover" }).click();

	await expect(
		page.getByText("Carla Mendes saiu da construtora"),
	).toBeVisible();
	await expect(page).toHaveURL("/people");
	await expect(list.getByRole("listitem")).toHaveCount(2);
	await page.reload();
	await expect(list.getByRole("listitem")).toHaveCount(2);
	await expect(list.getByText("Carla Mendes")).toHaveCount(0);
	await expect(
		list.getByRole("link", { name: /Bruno Teixeira/ }),
	).toContainText("Todas as obras");
});
