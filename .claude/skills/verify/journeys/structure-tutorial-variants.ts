export default async function structureTutorialVariants({ page, shot, expect, query }) {
	const phone = page.viewportSize().width < 768;
	const projectId = async (name) =>
		(await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = 'Construtora Horizonte'", [name]))[0].id;
	const insideWindow = (balloon) => expect.poll(async () => {
		const box = await balloon.boundingBox();
		const view = page.viewportSize();
		return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height;
	}, { message: "the balloon sits whole inside the window" }).toBe(true);
	const walk = async (name, stops) => {
		for (const [at, sentence] of stops.entries()) {
			const balloon = page.getByRole("dialog", { name: `Tutorial · ${at + 1} de ${stops.length}` });
			await expect(balloon).toBeVisible();
			await expect(balloon).toContainText(sentence);
			await insideWindow(balloon);
			const last = at === stops.length - 1;
			await expect(page.getByRole("button", { name: last ? "Entendi" : "Próximo" })).toBeFocused();
			await page.waitForTimeout(700);
			await shot(`${name}-${at + 1}`, { screenOnly: true });
			await page.getByRole("button", { name: last ? "Entendi" : "Próximo" }).click();
		}
		await expect(page.getByRole("dialog")).toHaveCount(0);
	};
	const toSection = async (step, section) => {
		if (phone) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
		else {
			await expect(page.getByRole("button", { name: "Tutorial", exact: true })).toBeFocused();
			await page.locator(`[data-tour-section="${section}"]`).evaluate((element) => element.scrollIntoView({ block: "start" }));
		}
	};
	const first = ["Cada faixa cria vários andares", "Cada final vira uma unidade", "Dúvida num passo?"];
	const types = ["Tipologia é a lista de cômodos", "As regras dizem qual tipologia"];
	const adjustments = "Um local com outras disciplinas";

	// Montar estrutura with two towers: step 2 names the towers too.
	const empty = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE o.name = 'Construtora Horizonte' AND NOT EXISTS (SELECT 1 FROM location l WHERE l.project_id = p.id) LIMIT 1"))[0].id;
	await page.goto(`/projects/${empty}/structure/new`);
	await walk("two-towers-towers", [...first, ...(phone ? [] : ["A prévia mostra o resultado"])]);
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await page.getByRole("textbox", { name: "Primeiro andar" }).first().fill("1");
	await page.getByRole("textbox", { name: "Último andar" }).first().fill("3");
	await page.getByRole("textbox", { name: "Finais" }).first().fill("01, 02");
	await page.getByRole("textbox", { name: "Primeiro andar" }).nth(1).fill("1");
	await page.getByRole("textbox", { name: "Último andar" }).nth(1).fill("3");
	await page.getByRole("textbox", { name: "Finais" }).nth(1).fill("01, 02");
	const areas = ["Cada área comum fica na obra, nas torres escolhidas ou num andar só."];
	const fillUntilTall = async () => {
		const field = page.getByPlaceholder("Ex.: Guarita");
		for (let at = 1; at <= 40; at++) {
			await field.fill(`Área comum com nome bem comprido número ${at} do condomínio`);
			await field.press("Enter");
			const tall = await page.locator('[data-tour-anchor]').first().evaluate((title) => title.parentElement.getBoundingClientRect().height > window.innerHeight - 280);
			if (tall) return;
		}
		throw new Error("the Da obra group never grew taller than the window");
	};
	await toSection("Áreas comuns", "areas");
	await walk("two-towers-areas", areas);
	await fillUntilTall();
	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	if (!phone) {
		for (let at = 1; at <= 4; at++) await page.getByRole("button", { name: "Próximo" }).click();
		const stops = 9;
		const balloon = page.getByRole("dialog", { name: `Tutorial · 5 de ${stops}` });
		await expect(balloon).toContainText(areas[0]);
		await insideWindow(balloon);
		await page.waitForTimeout(700);
		await shot("two-towers-areas-filled", { screenOnly: true });
		await page.getByRole("button", { name: "Pular" }).click();
	} else {
		await walk("two-towers-areas-filled", areas);
	}

	// Adicionar andares à Torre B: four steps, no Áreas comuns and no Criar estrutura stop.
	const jardins = await projectId("Residencial Jardins");
	const towerB = (await query("SELECT l.id FROM location l JOIN project p ON p.id = l.project_id WHERE p.name = 'Residencial Jardins' AND l.type = 'tower' AND l.name = 'Torre B'"))[0].id;
	const top = (await query("SELECT count(*)::int AS n FROM location WHERE parent_id = $1 AND type = 'floor'", [towerB]))[0].n;
	await page.goto(`/projects/${jardins}/structure/new?tower=${towerB}`);
	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	if (!phone) {
		await walk("add-floors-all", [...first, "A prévia mostra o resultado", ...types, adjustments]);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		return;
	}
	await walk("add-floors-towers", first);
	const range = async (last, finals) => {
		await page.getByRole("textbox", { name: "Último andar", exact: true }).fill(String(last));
		await page.getByRole("textbox", { name: "Finais", exact: true }).fill(finals);
	};
	await range(top + 250, "01, 30");
	await toSection("Tipologias", "types");
	await walk("add-floors-types", types);
	await toSection("Disciplinas", "disciplines");
	await walk("add-floors-disciplines", [adjustments]);
	await toSection("Prévia", "preview");
	const units = Number((await page.getByText(/\d+ unidades/).first().textContent()).match(/(\d+) unidades/)[1]);
	expect(units).toBeGreaterThan(5000);
	await page.waitForTimeout(1000);
	await expect(page.locator('[data-tour="facade"]')).toHaveCount(0);
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(page.getByRole("button", { name: "Tutorial", exact: true })).toHaveCount(0);
	await expect.poll(async () => (await query("SELECT count(*)::int AS n FROM tutorial_seen WHERE chapter = 'structure.preview'"))[0].n).toBe(0);
	await shot("add-floors-preview-over-limit", { screenOnly: true });
	await page.getByRole("button", { name: "Voltar" }).click();
	await page.getByRole("button", { name: "Voltar" }).click();
	await page.getByRole("button", { name: "Voltar" }).click();
	await range(top + 2, "01, 02");
	await toSection("Tipologias", "types");
	await toSection("Disciplinas", "disciplines");
	await toSection("Prévia", "preview");
	await walk("add-floors-preview", ["Toque num local da prévia"]);
	await expect(page.locator('[data-tour="facade"]')).toHaveCount(1);
}
