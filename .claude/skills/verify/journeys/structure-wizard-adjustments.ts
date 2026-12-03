export default async function structureWizardAdjustments({ page, shot, expect, query }) {
	const phone = page.viewportSize().width < 768;
	const project = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = 'Galpão Logístico Sul' AND o.name = 'Construtora Horizonte'"))[0].id;
	await page.goto(`/projects/${project}/structure/new`);
	await page.getByLabel("Primeiro andar", { exact: true }).fill("1");
	await page.getByLabel("Último andar", { exact: true }).fill("3");
	await page.getByLabel("Finais", { exact: true }).fill("01, 02");
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).check();
	if (phone) {
		for (const step of ["Áreas comuns", "Tipologias", "Disciplinas"]) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	}
	await expect(page.getByText("Hidráulica", { exact: true }).first()).toBeVisible();
	const capture = async (name) => {
		await shot(name);
		if (phone) {
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			await page.waitForTimeout(300);
			await shot(`${name}-end`, { screenOnly: true });
		}
	};
	await page.getByRole("button", { name: "Ajustar disciplinas" }).click();
	const batch = page.getByRole("dialog", { name: "Disciplinas em lote" });
	await batch.getByLabel("Andar", { exact: true }).selectOption({ label: "2º andar" });
	await batch.getByRole("checkbox", { name: "Hidráulica" }).click();
	await expect(batch.getByRole("button", { name: "Aplicar a 3 locais" })).toBeEnabled();
	await batch.getByRole("heading", { name: "Disciplinas em lote" }).click();
	await page.waitForTimeout(600);
	await shot("batch-open");
	await batch.getByRole("button", { name: "Aplicar a 3 locais" }).click();
	await expect(batch).toBeHidden();
	await expect(page.getByText("2º andar, Torre A · 3 locais")).toBeVisible();
	await expect(page.getByText("Desliga Hidráulica.", { exact: true })).toBeVisible();
	await capture("adjustment-row");
	await page.route("**/api/projects/*/disciplines", (route) => route.abort());
	await page.reload();
	await expect(page.getByText("2º andar, Torre A · 3 locais")).toBeVisible();
	const toLastStep = page.getByRole("button", { name: /^Continuar · / });
	while (await toLastStep.count()) await toLastStep.click();
	await page.getByRole("button", { name: "Criar estrutura" }).click();
	if (phone) {
		await expect(page.getByRole("heading", { level: 2, name: "Disciplinas" })).toBeVisible();
		while (await toLastStep.count()) await toLastStep.click();
	}
	await expect(page.getByText("Não foi possível carregar as disciplinas. Confira sua conexão e tente de novo.").last()).toBeVisible({ timeout: 30_000 });
	await capture("held-failure");
	await page.unroute("**/api/projects/*/disciplines");
}
