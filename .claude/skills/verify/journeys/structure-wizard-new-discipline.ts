export default async function structureWizardNewDiscipline({ page, shot: rawShot, expect, query }) {
	const phone = page.viewportSize().width < 768;
	const shot = async (name, options) => {
		await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
		await rawShot(name, options);
	};
	const capture = async (name) => {
		await shot(name);
		if (phone) {
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			await shot(`${name}-end`, { screenOnly: true });
		}
	};
	const galpao = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = 'Galpão Logístico Sul' AND o.name = 'Construtora Horizonte'"))[0].id;
	await page.goto(`/projects/${galpao}/structure/new`);
	if (phone) {
		await page.getByLabel("Primeiro andar", { exact: true }).fill("1");
		await page.getByLabel("Último andar", { exact: true }).fill("2");
		await page.getByLabel("Finais", { exact: true }).fill("01");
		for (const step of ["Áreas comuns", "Tipologias", "Disciplinas"]) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	}
	const newButton = page.getByRole("button", { name: "Nova disciplina" });
	const dialog = page.getByRole("dialog", { name: "Nova disciplina" });
	const nameField = dialog.getByLabel("Nome");
	const everywhere = dialog.getByRole("radio", { name: "Na obra toda" });
	const whereOn = dialog.getByRole("radio", { name: "Só onde for ligada" });
	const create = dialog.getByRole("button", { name: "Criar" });
	const limit = page.getByText("Esta obra já tem 10 disciplinas extras, o máximo.");
	const requests = [];
	page.on("request", (request) => {
		if (request.method() !== "GET" && request.url().includes("/api/")) requests.push(request.url());
	});

	await expect(newButton).toBeVisible();
	await newButton.click();
	await expect(nameField).toBeFocused();
	await nameField.fill("Gesso");
	await expect(create).toBeDisabled();
	await shot("W6c-no-choice");
	await everywhere.click();
	await expect(create).toBeEnabled();
	await shot("W6c-everywhere");
	await nameField.fill("elétrica");
	await create.click();
	await expect(dialog.getByText("Elétrica já existe nesta obra.")).toBeVisible();
	await shot("W6c-name-taken");
	await nameField.fill("Gesso");
	await create.click();
	await expect(dialog).toHaveCount(0);
	await expect(newButton).toBeFocused();

	await newButton.click();
	await nameField.fill("Sauna");
	await whereOn.click();
	await create.click();
	await expect(dialog).toHaveCount(0);
	const gesso = page.getByRole("listitem").filter({ hasText: "Gesso" });
	await expect(gesso.getByText("Na obra toda")).toBeVisible();
	await expect(page.getByRole("listitem").filter({ hasText: "Sauna" }).getByText("Só onde for ligada")).toBeVisible();
	await expect(page.getByRole("listitem").filter({ hasText: "Hidráulica" }).getByRole("button", { name: /^Tirar a disciplina/ })).toHaveCount(0);
	await capture("W6d-draft-disciplines");

	for (let at = 1; at <= 10 && (await newButton.count()) > 0; at++) {
		await newButton.click();
		await nameField.fill(`Extra ${at}`);
		await whereOn.click();
		await create.click();
		await expect(dialog).toHaveCount(0);
	}
	await expect(limit).toBeVisible();
	await expect(newButton).toHaveCount(0);
	await capture("W6e-limit");

	await page.getByRole("button", { name: "Tirar a disciplina Sauna" }).click();
	await expect(page.getByText("Sauna", { exact: true })).toHaveCount(0);
	await expect(newButton).toBeFocused();
	expect(requests).toEqual([]);
}
