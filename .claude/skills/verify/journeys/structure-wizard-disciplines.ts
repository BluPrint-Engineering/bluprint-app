export default async function structureWizardDisciplines({ page, shot, expect, query }) {
	const phone = page.viewportSize().width < 768;
	const project = async (name) => (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = 'Construtora Horizonte'", [name]))[0].id;
	const capture = async (name) => {
		await expect(page.getByText("Hidráulica", { exact: true })).toBeVisible();
		await shot(name);
		if (phone) {
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			await shot(`${name}-end`, { screenOnly: true });
		}
	};
	const mount = await project("Galpão Logístico Sul");
	await page.goto(`/projects/${mount}/structure/new`);
	if (phone) {
		await page.getByLabel("Primeiro andar", { exact: true }).fill("1");
		await page.getByLabel("Último andar", { exact: true }).fill("2");
		await page.getByLabel("Finais", { exact: true }).fill("01");
		for (const step of ["Áreas comuns", "Tipologias", "Disciplinas"]) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	}
	await capture("mount-disciplines");
	const jardins = await project("Residencial Jardins");
	const tower = (await query("SELECT id FROM location WHERE project_id = $1 AND type = 'tower' AND name = 'Torre B'", [jardins]))[0].id;
	await page.goto(`/projects/${jardins}/structure/new?tower=${tower}`);
	if (phone) {
		await page.getByLabel("Último andar", { exact: true }).fill("11");
		await page.getByLabel("Finais", { exact: true }).fill("01");
		await page.getByRole("button", { name: "Continuar · Tipologias" }).click();
		await page.getByRole("button", { name: "Tirar a regra 2" }).click();
		await page.getByRole("button", { name: "Continuar · Disciplinas" }).click();
	} else await page.getByRole("heading", { name: "Disciplinas", exact: true }).scrollIntoViewIfNeeded();
	await capture("add-floors-disciplines");
}
