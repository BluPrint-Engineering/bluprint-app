export default async function structureWizardRuleConflicts({ page, shot, expect, query }) {
	const phone = (page.viewportSize()?.width ?? 1280) < 768;
	const patio = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = 'Edifício Pátio Central' AND o.name = 'Construtora Horizonte'"))[0].id;
	await page.goto(`/projects/${patio}/structure/new`);
	await page.getByRole("textbox", { name: "Primeiro andar", exact: true }).fill("2");
	await page.getByRole("textbox", { name: "Último andar", exact: true }).fill("10");
	await page.getByRole("textbox", { name: "Finais", exact: true }).fill("01, 04");
	if (phone) {
		await page.getByRole("button", { name: "Continuar · Áreas comuns" }).click();
		await page.getByRole("button", { name: "Continuar · Tipologias" }).click();
	}
	await page.getByRole("button", { name: "Nova tipologia", exact: true }).click();
	await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Tipologia B");
	await page.getByRole("button", { name: "Criar", exact: true }).click();
	await page.getByRole("button", { name: "Regra", exact: true }).click();
	await page.getByRole("combobox", { name: "Tipologia da regra 2" }).selectOption({ label: "Tipologia B" });
	await page.getByRole("button", { name: "Finais da regra 2" }).click();
	await page.getByRole("menuitemcheckbox", { name: "03", exact: true }).click();
	await page.getByRole("menuitemcheckbox", { name: "04", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu", { name: "Finais da regra 2" })).toHaveCount(0);
	await expect(page.getByText("Regra 1 (Tipologia A) e regra 2 (Tipologia B): 203 a 1003 e 204 a 1004.")).toBeVisible();
	await shot("w5b-rules");
	if (phone) {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await shot("w5b-rules-end", { screenOnly: true });
		await page.getByRole("button", { name: "Continuar · Disciplinas" }).click();
		await page.getByRole("button", { name: "Continuar · Prévia" }).click();
	}
	await expect(page.getByRole("button", { name: "203, regras em conflito" })).toBeVisible();
	await shot("w5b-preview");
	if (phone) {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await shot("w5b-preview-end", { screenOnly: true });
	}
}
