export default async function structureReserve({ page, shot, expect, query }) {
	const row = (
		await query(
			"SELECT p.id AS project, l.id AS floor FROM location l JOIN project p ON p.id = l.project_id JOIN organization o ON o.id = p.organization_id WHERE o.name = 'Vértice Engenharia' AND p.name = 'Residencial Jardins' AND l.type = 'floor' AND l.name = '1º andar'",
		)
	)[0];

	await page.goto(`/projects/${row.project}/locations/${row.floor}`);
	const add = page.getByRole("button", { name: "Adicionar unidade" });
	await expect(add).toBeDisabled();
	await expect(add).toHaveAccessibleDescription("A reserva da obra acabou. Alterar reserva");
	const addArea = page.getByRole("button", { name: "Adicionar área comum" });
	await expect(addArea).toBeDisabled();
	await expect(addArea).toHaveAccessibleDescription("A reserva da obra acabou. Alterar reserva");
	await shot("f5b-reserve-over-admin");

	await page.getByRole("button", { name: "Alterar reserva" }).first().click();
	await expect(page.getByRole("dialog", { name: "Alterar reserva" })).toBeVisible();
	await shot("f5b-alter-reserve");

	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Ações da unidade 101" }).click();
	await page.getByRole("menuitem", { name: "Duplicar unidade" }).click();
	const duplicate = page.getByRole("dialog", { name: "Duplicar a unidade 101" });
	await expect(duplicate).toBeVisible();
	await expect(duplicate.getByRole("alert")).toHaveText("Duplicar a unidade 101 usa 1 unidade e a reserva da obra acabou. Alterar reserva");
	await expect(duplicate.getByRole("button", { name: "Duplicar", exact: true })).toBeDisabled();
	await page.waitForTimeout(300);
	await shot("r9b-duplicate-reserve-over");
	await duplicate.getByRole("button", { name: "Alterar reserva" }).click();
	await expect(page.getByRole("dialog", { name: "Alterar reserva" })).toBeVisible();
	await page.waitForTimeout(300);
	await shot("r9b-duplicate-alter-reserve");

	await page.goto(`/projects/${row.project}`);
	const facadeArea = page.getByRole("button", { name: "Adicionar área comum" });
	await expect(facadeArea).toBeDisabled();
	await expect(facadeArea).toHaveAccessibleDescription("A reserva da obra acabou. Alterar reserva");
	await shot("l8-facade-area-reserve-over");

	await page.getByRole("link", { name: "Adicionar andares" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Adicionar andares" })).toBeVisible();
	await page.getByRole("textbox", { name: "Último andar" }).fill("4");
	await expect(page.getByRole("textbox", { name: "Finais", exact: true })).toHaveValue("");
	await page.getByRole("textbox", { name: "Finais", exact: true }).fill("01, 02");
	const phone = page.viewportSize().width < 768;
	if (phone) {
		await page.getByRole("button", { name: "Continuar · Tipologias" }).click();
		await page.getByRole("button", { name: "Continuar · Disciplinas" }).click();
		await page.getByRole("button", { name: "Continuar · Prévia" }).click();
	}
	await expect(page.getByText("Faltam 2 unidades na reserva")).toBeVisible();
	await expect(page.getByText(/^Estes andares usam\s2 e a reserva da obra acabou\./)).toBeVisible();
	await expect(page.getByText(/^Estes andares usam\s2 de 6 reservadas\.$/)).toBeVisible();
	await expect(page.getByRole("button", { name: "Alterar reserva" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Adicionar 1 andar" })).toBeDisabled();
	await shot("w9b-add-floors-over-reserve");
	if (phone) {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await shot("w9b-add-floors-over-reserve-end", { screenOnly: true });
	}
}
