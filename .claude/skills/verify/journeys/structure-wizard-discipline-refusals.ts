export default async function structureWizardDisciplineRefusals({ page, shot: rawShot, expect, query }) {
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
	const projectName = phone ? "Villa Toscana" : "Edifício Solar do Campo";
	const project = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = 'Construtora Horizonte'", [projectName]))[0].id;
	const unitsOf = async () => (await query("SELECT count(*)::int AS n FROM location WHERE project_id = $1 AND type = 'unit'", [project]))[0].n;
	const createElsewhere = async (name) => {
		const answer = await page.request.post(`/api/projects/${project}/disciplines`, { data: { id: crypto.randomUUID(), name, appliesEverywhere: false } });
		expect(answer.status()).toBe(201);
	};
	const dialog = page.getByRole("dialog", { name: "Nova disciplina" });
	const addToDraft = async (name) => {
		await page.getByRole("button", { name: "Nova disciplina" }).click();
		await dialog.getByLabel("Nome").fill(name);
		await dialog.getByRole("radio", { name: "Na obra toda" }).click();
		await dialog.getByRole("button", { name: "Criar" }).click();
		await expect(dialog).toHaveCount(0);
	};
	const toDisciplines = async (steps) => {
		if (phone) for (const step of [...steps, "Disciplinas"]) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	};
	const send = async (button) => {
		if (phone) await page.getByRole("button", { name: "Continuar · Prévia" }).click();
		await page.getByRole("button", { name: button }).click();
	};
	const draftRow = (name) => page.getByRole("listitem").filter({ has: page.getByRole("button", { name: `Tirar a disciplina ${name}` }) });
	const expectNameTaken = async (name) => {
		if (phone) await expect(page.getByRole("heading", { level: 2, name: "Disciplinas" })).toBeVisible();
		await expect(draftRow(name)).toBeFocused();
		await expect(draftRow(name).getByText(`${name} já existe nesta obra.`)).toBeVisible();
		await expect(page.getByText(name, { exact: true })).toHaveCount(2);
		await expect(page.getByText("Não foi possível criar a estrutura", { exact: false })).toHaveCount(0);
	};
	const limitAlert = page.getByRole("alert").filter({ hasText: "Esta obra já tem 10 disciplinas extras, o máximo." });

	await page.goto(`/projects/${project}/structure/new`);
	await page.getByLabel("Primeiro andar", { exact: true }).fill("1");
	await page.getByLabel("Último andar", { exact: true }).fill("2");
	await page.getByLabel("Finais", { exact: true }).fill("01");
	await toDisciplines(["Áreas comuns", "Tipologias"]);
	await addToDraft("Gesso");
	await createElsewhere("Gesso");
	await send("Criar estrutura");
	await expectNameTaken("Gesso");
	await capture("name-taken");

	await page.getByRole("button", { name: "Tirar a disciplina Gesso" }).click();
	await expect(page.getByText("Gesso já existe nesta obra.")).toHaveCount(0);
	await send("Criar estrutura");
	await expect(page.getByText(/^Estrutura criada/)).toBeVisible();
	expect(await unitsOf()).toBe(2);

	const tower = (await query("SELECT id FROM location WHERE project_id = $1 AND type = 'tower'", [project]))[0].id;
	await page.goto(`/projects/${project}/structure/new?tower=${tower}`);
	await expect(page.getByRole("textbox", { name: "Do andar", exact: true })).toHaveValue("3");
	await page.getByRole("textbox", { name: "Último andar", exact: true }).fill("3");
	await page.getByRole("textbox", { name: "Finais", exact: true }).fill("01");
	await toDisciplines(["Tipologias"]);
	await addToDraft("Drywall");
	await createElsewhere("Drywall");
	await send("Adicionar 1 andar");
	await expectNameTaken("Drywall");
	await capture("add-floors-name-taken");

	await page.getByRole("button", { name: "Tirar a disciplina Drywall" }).click();
	await expect(page.getByText("Drywall já existe nesta obra.")).toHaveCount(0);
	await addToDraft("Forro");
	for (let at = 1; at <= 8; at++) await createElsewhere(`Extra ${at}`);
	await send("Adicionar 1 andar");
	if (phone) await expect(page.getByRole("heading", { level: 2, name: "Disciplinas" })).toBeVisible();
	await expect(limitAlert).toBeFocused();
	await capture("add-floors-limit");

	await page.getByRole("button", { name: "Tirar a disciplina Forro" }).click();
	await expect(limitAlert).toHaveCount(0);
	await send("Adicionar 1 andar");
	await expect(page.getByText("1 andar adicionado.")).toBeVisible();
	expect(await unitsOf()).toBe(3);
}
