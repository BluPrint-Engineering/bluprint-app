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
	const create = async () => {
		if (phone) await page.getByRole("button", { name: "Continuar · Prévia" }).click();
		await page.getByRole("button", { name: "Criar estrutura" }).click();
	};
	const draftRow = (name) => page.getByRole("listitem").filter({ has: page.getByRole("button", { name: `Tirar a disciplina ${name}` }) });
	const limitAlert = page.getByRole("alert").filter({ hasText: "Esta obra já tem 10 disciplinas extras, o máximo." });

	await page.goto(`/projects/${project}/structure/new`);
	await page.getByLabel("Primeiro andar", { exact: true }).fill("1");
	await page.getByLabel("Último andar", { exact: true }).fill("2");
	await page.getByLabel("Finais", { exact: true }).fill("01");
	if (phone) for (const step of ["Áreas comuns", "Tipologias", "Disciplinas"]) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	await addToDraft("Gesso");
	await createElsewhere("Gesso");
	await create();

	if (phone) await expect(page.getByRole("heading", { level: 2, name: "Disciplinas" })).toBeVisible();
	await expect(draftRow("Gesso")).toBeFocused();
	await expect(draftRow("Gesso").getByText("Gesso já existe nesta obra.")).toBeVisible();
	await expect(page.getByText("Gesso", { exact: true })).toHaveCount(2);
	await expect(page.getByText("Não foi possível criar a estrutura", { exact: false })).toHaveCount(0);
	await capture("name-taken");

	await page.getByRole("button", { name: "Tirar a disciplina Gesso" }).click();
	await expect(page.getByText("Gesso já existe nesta obra.")).toHaveCount(0);
	await addToDraft("Drywall");
	for (let at = 1; at <= 9; at++) await createElsewhere(`Extra ${at}`);
	await create();

	if (phone) await expect(page.getByRole("heading", { level: 2, name: "Disciplinas" })).toBeVisible();
	await expect(limitAlert).toBeFocused();
	await capture("limit");

	await page.getByRole("button", { name: "Tirar a disciplina Drywall" }).click();
	await expect(limitAlert).toHaveCount(0);
	await create();
	await expect(page.getByText(/^Estrutura criada/)).toBeVisible();
	const units = await query("SELECT count(*)::int AS n FROM location WHERE project_id = $1 AND type = 'unit'", [project]);
	expect(units[0].n).toBe(2);
}
