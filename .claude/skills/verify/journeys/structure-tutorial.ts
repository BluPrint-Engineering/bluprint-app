export default async function structureTutorial({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const size = phone ? 3 : 4;
	const project = (await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE o.name = 'Construtora Horizonte' AND NOT EXISTS (SELECT 1 FROM location l WHERE l.project_id = p.id) LIMIT 1"))[0]?.id;
	if (!project) throw new Error("no empty obra in the seed");
	await page.goto(`/projects/${project}/structure/new`);
	await page.evaluate(() => document.fonts.ready);
	for (let stop = 1; stop <= size; stop++) {
		const balloon = page.getByRole("dialog", { name: `Tutorial · ${stop} de ${size}` });
		await expect(balloon).toBeVisible();
		await expect(page.getByRole("button", { name: stop === size ? "Entendi" : "Próximo" })).toBeFocused();
		await page.waitForTimeout(500);
		await shot(`stop-${stop}`, { screenOnly: true });
		if (stop < size) await page.getByRole("button", { name: "Próximo" }).click();
	}
	await page.getByRole("button", { name: "Entendi" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect.poll(async () => (await query("SELECT chapter FROM tutorial_seen")).map((row) => row.chapter)).toEqual(["structure.towers"]);
	await shot("after-entendi", { screenOnly: true });
	const walk = async (name, stops) => {
		for (const [at, sentence] of stops.entries()) {
			const balloon = page.getByRole("dialog", { name: `Tutorial · ${at + 1} de ${stops.length}` });
			await expect(balloon).toBeVisible();
			await expect(balloon).toContainText(sentence);
			await expect.poll(async () => {
				const box = await balloon.boundingBox();
				const view = page.viewportSize();
				return !!box && box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height;
			}, { message: "the balloon sits whole inside the window" }).toBe(true);
			const last = at === stops.length - 1;
			await expect(page.getByRole("button", { name: last ? "Entendi" : "Próximo" })).toBeFocused();
			await page.waitForTimeout(700);
			await shot(`${name}-${at + 1}`, { screenOnly: true });
			await page.getByRole("button", { name: last ? "Entendi" : "Próximo" }).click();
		}
		await expect(page.getByRole("dialog")).toHaveCount(0);
	};
	await page.getByLabel("Primeiro andar").fill("1");
	await page.getByLabel("Último andar").fill("4");
	await page.getByRole("textbox", { name: "Finais" }).fill("01, 02");
	const create = "O rascunho fica guardado até você criar a estrutura.";
	const chapters = [
		["areas", "Áreas comuns", "areas", ["Cada área comum fica na obra ou num andar só."]],
		["types", "Tipologias", "types", ["Tipologia é a lista de cômodos de um tipo de unidade.", "As regras dizem qual tipologia cada unidade recebe, por final e andar."]],
		["disciplines", "Disciplinas", "disciplines", ["Um local com outras disciplinas, como a garagem, se ajusta aqui.", ...(phone ? [] : [create])]],
	];
	if (phone) chapters.push(["preview", "Prévia", "preview", ["Toque num local da prévia para conferir o que ele vai receber.", create]]);
	for (const [name, step, section, stops] of chapters) {
		if (phone) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
		else {
			await expect(page.getByRole("button", { name: "Tutorial", exact: true })).toBeFocused();
			await page.locator(`[data-tour-section="${section}"]`).evaluate((element) => element.scrollIntoView({ block: "start" }));
		}
		await walk(name, stops);
	}
	await expect.poll(async () => (await query("SELECT chapter FROM tutorial_seen ORDER BY chapter")).map((row) => row.chapter)).toEqual(
		["structure.areas", "structure.disciplines", "structure.towers", "structure.types", ...(phone ? ["structure.preview"] : [])].sort(),
	);
	await page.evaluate(() => window.scrollTo(0, 0));
	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect.poll(async () => (await query("SELECT count(*)::int AS n FROM tutorial_seen"))[0].n).toBe(5);
	await shot("after-pular", { screenOnly: true });
	await page.getByRole("link", { name: /^Galpão/ }).first().evaluate((link) => {
		if (link.lastChild) link.lastChild.textContent = "Condomínio Residencial ".repeat(5).trim();
	});
	await page.evaluate(() => window.scrollTo(0, 0));
	await shot("long-name-header", { screenOnly: true });
}
