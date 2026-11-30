export default async function structureWizardRuleTowers({ page, shot, expect, query }) {
	const phone = (page.viewportSize()?.width ?? 1280) < 768;
	const continueTo = async (step) => {
		if (phone) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	};
	const backTo = async (steps) => {
		if (phone) for (let back = 0; back < steps; back++) await page.getByRole("button", { name: "Voltar" }).click();
	};
	const endOfStep = async (name) => {
		if (!phone) return;
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await shot(`${name}-end`, { screenOnly: true });
	};
	const field = (name, at = 0) => page.getByRole("textbox", { name, exact: true }).nth(at);
	const rule = page.getByRole("group", { name: "Regra 1" });
	const towersButton = rule.getByRole("button", { name: "Torres da regra 1" });
	const menu = page.getByRole("menu", { name: "Torres da regra 1" });
	const item = (name) => menu.getByRole("menuitemcheckbox", { name, exact: true });
	const tick = async (...names) => {
		await towersButton.click();
		await expect(menu).toBeVisible();
		for (const name of names) await item(name).click();
		await page.keyboard.press("Escape");
		await expect(menu).toHaveCount(0);
	};
	const optionsOf = async (name) => await rule.getByRole("combobox", { name }).locator("option").allTextContents();

	const patio = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = 'Edifício Pátio Central' AND o.name = 'Construtora Horizonte'"))[0].id;
	await page.goto(`/projects/${patio}/structure/new`);
	await expect(page.getByRole("heading", { level: 1, name: "Montar estrutura" })).toBeVisible();
	await field("Primeiro andar").fill("1");
	await field("Último andar").fill("2");
	await field("Finais").fill("01, 02");
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await field("Último andar", 1).fill("5");
	await field("Finais", 1).fill("01, 04");
	await field("Finais", 1).blur();
	await continueTo("Áreas comuns");
	await continueTo("Tipologias");

	await expect(towersButton).toContainText("Torre A");
	await expect(rule.getByText("4 unidades")).toBeVisible();
	await expect(rule.getByRole("combobox", { name: "Torre da regra 1" })).toHaveCount(0);
	await towersButton.click();
	await expect(menu).toBeVisible();
	await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Todas as torres", "Torre A", "Torre B"]);
	await expect(menu.getByText("Uma torre criada depois não entra nesta regra.")).toBeVisible();
	await page.waitForTimeout(300);
	await shot("w5d-towers-menu", { screenOnly: true });
	await page.keyboard.press("Escape");
	await expect(menu).toHaveCount(0);
	await endOfStep("w5d-towers-menu");

	await expect(await optionsOf("Do andar da regra 1")).toEqual(["Primeiro", "1º", "2º"]);
	await tick("Torre B");
	await expect(towersButton).toContainText("Todas as torres");
	await expect(await optionsOf("Do andar da regra 1")).toEqual(["Primeiro", "1º", "2º", "3º", "4º", "5º"]);
	await rule.getByRole("button", { name: "Finais da regra 1" }).click();
	await expect(page.getByRole("menu", { name: "Finais da regra 1" }).getByRole("menuitemcheckbox")).toHaveText(["Todos os finais", "01", "02", "03", "04"]);
	await page.getByRole("menuitemcheckbox", { name: "04", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(rule.getByText("5 unidades")).toBeVisible();
	await expect(rule.getByText("Escolha ao menos um final.")).toHaveCount(0);
	await shot("w5d-all-towers");
	await endOfStep("w5d-all-towers");

	await rule.getByRole("button", { name: "Finais da regra 1" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Todos os finais", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(towersButton).toContainText("Todas as torres");
	await expect(rule.getByText("24 unidades")).toBeVisible();

	await backTo(2);
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await continueTo("Áreas comuns");
	await continueTo("Tipologias");
	await expect(towersButton).toContainText("Torre A e Torre B");
	await expect(rule.getByText("24 unidades")).toBeVisible();
	await shot("w5d-tower-created-later");
	await endOfStep("w5d-tower-created-later");

	await tick("Torre A", "Torre B");
	await expect(towersButton).toContainText("Nenhuma torre");
	await expect(rule.getByText("Escolha ao menos uma torre.")).toBeVisible();
	await expect(rule.getByText("0 unidades")).toBeVisible();
	await shot("w5d-no-tower");
	await endOfStep("w5d-no-tower");
}
