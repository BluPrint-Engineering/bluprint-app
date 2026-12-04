export default async function structureWizardPreview({ page, shot, expect, query, device }) {
	const name = device === "phone" ? "Galpão Logístico Sul" : "Villa Toscana";
	const [project] = await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = $2", [name, "Construtora Horizonte"]);
	await page.goto(`/projects/${project.id}/structure/new`);
	await page.getByRole("textbox", { name: "Primeiro andar" }).fill("1");
	await page.getByRole("textbox", { name: "Último andar" }).fill("2");
	await page.getByRole("textbox", { name: "Finais" }).fill("01, 02");
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	if (device === "phone") await page.getByRole("button", { name: "Continuar · Áreas comuns" }).click();
	for (const area of ["Guarita", "Piscina", "Salão de festas", "Academia", "Churrasqueira", "Playground"]) {
		await page.getByLabel("Área comum da obra").fill(area);
		await page.getByLabel("Área comum da obra").press("Enter");
	}
	await page.getByLabel("Área comum de cada torre").fill("Salão de festas");
	await page.getByLabel("Área comum de cada torre").press("Enter");
	if (device === "phone") {
		await page.getByRole("button", { name: "Continuar · Tipologias" }).click();
		await page.getByRole("button", { name: "Continuar · Disciplinas" }).click();
		await page.getByRole("button", { name: "Continuar · Prévia" }).click();
	}
	const preview = device === "phone" ? page.getByRole("main") : page.getByRole("complementary", { name: "Prévia" });
	await expect(preview.getByText("Da torre", { exact: true })).toHaveCount(2);
	await expect(preview.getByText("Da obra", { exact: true })).toBeVisible();
	const areaTags = preview.locator("li").filter({ has: page.getByText(/^Da (torre|obra)$/) }).locator(":scope > span:last-child > button");
	await expect(areaTags).toHaveCount(8);
	expect(await areaTags.evaluateAll((tags) => tags.filter((tag) => tag.scrollWidth > tag.clientWidth).map((tag) => tag.textContent))).toEqual([]);
	await shot("w7-preview");
	if (device === "phone") {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await shot("w7-preview-end", { screenOnly: true });
	}
}
