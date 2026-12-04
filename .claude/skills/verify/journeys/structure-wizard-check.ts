const unpaintedFacadeRowsOnScreen = (preview) =>
	preview
		.getByRole("list", { name: /^Fachada da / })
		.getByRole("listitem")
		.evaluateAll(
			(rows) =>
				rows.filter((row) => {
					const { top, bottom } = row.getBoundingClientRect();
					return bottom > 0 && top < window.innerHeight && !row.firstElementChild?.checkVisibility({ contentVisibilityAuto: true });
				}).length,
		);

export default async function structureWizardCheck({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const [project] = await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = $2", ["Villa Toscana", "Construtora Horizonte"]);
	await page.goto(`/projects/${project.id}/structure/new`);
	await page.getByRole("textbox", { name: "Primeiro andar", exact: true }).fill("2");
	await page.getByRole("textbox", { name: "Último andar", exact: true }).fill("4");
	await page.getByRole("textbox", { name: "Finais", exact: true }).fill("01, 02");
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("combobox", { name: "Tipologia dos halls (opcional)" }).selectOption({ label: "Nova tipologia de área comum…" });
	await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Hall padrão");
	await page.getByRole("button", { name: "Criar", exact: true }).click();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	if (phone) await page.getByRole("button", { name: "Continuar · Áreas comuns" }).click();
	await page.getByLabel("Área comum da obra").fill("Garagem");
	await page.getByLabel("Área comum da obra").press("Enter");
	await page.getByLabel("Área comum de cada torre").fill("Salão de festas");
	await page.getByLabel("Área comum de cada torre").press("Enter");
	if (phone) await page.getByRole("button", { name: "Continuar · Tipologias" }).click();
	for (const room of ["Sala", "Cozinha", "Quarto"]) {
		await page.getByLabel("Novo cômodo").first().fill(room);
		await page.getByLabel("Novo cômodo").first().press("Enter");
	}
	await page.getByLabel("Novo cômodo").nth(1).fill("Circulação");
	await page.getByLabel("Novo cômodo").nth(1).press("Enter");
	if (phone) {
		await page.getByRole("button", { name: "Continuar · Disciplinas" }).click();
		await page.getByRole("button", { name: "Continuar · Prévia" }).click();
	}
	const preview = phone ? page.getByRole("main") : page.getByRole("complementary", { name: "Prévia" });
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await shot("w8-preview");
	if (phone) {
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await expect.poll(() => unpaintedFacadeRowsOnScreen(preview), { message: "façade rows on screen are painted before w8-preview-end" }).toBe(0);
		await shot("w8-preview-end", { screenOnly: true });
	}
	const towerA = preview.getByRole("list", { name: "Fachada da Torre A" });
	const scrollOf = (cell) =>
		cell.evaluate((element) => {
			let box = element.parentElement;
			while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
			return { page: window.scrollY, box: box ? box.scrollTop : null };
		});
	const checkOf = (name) => (phone ? page.getByRole("dialog", { name }) : page.getByRole("complementary", { name: "Conferência" }));
	const checkShot = async (name) => {
		await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished)));
		if (phone) await shot(name, { screenOnly: true });
		else await shot(name);
	};
	const endShot = async (check, name, lastRow) => {
		if (!phone) return;
		await check.evaluate((element) => element.scrollTo(0, element.scrollHeight));
		await expect(check.getByText(lastRow, { exact: true })).toBeInViewport({ ratio: 1 });
		await shot(name, { screenOnly: true });
	};

	const unit = towerA.getByRole("button", { name: "201, Tipologia A" });
	if (phone) await unit.evaluate((element) => element.scrollIntoView({ block: "center" }));
	else await page.evaluate(() => window.scrollTo(0, 240));
	const unitScroll = await scrollOf(unit);
	await unit.click();
	const unitCheck = checkOf("201");
	await expect(unitCheck.getByText("Unidade · só leitura, nada aqui é salvo")).toBeVisible();
	await expect(unitCheck.getByText("Torre A › 2º andar › 201")).toBeVisible();
	await expect(unitCheck.getByText("Hidráulica e Elétrica. Geral vale sempre.")).toBeVisible();
	await expect(page).toHaveURL(/check=/);
	await checkShot("w8-201");
	await endShot(unitCheck, "w8-201-end", "Usa 1 da reserva.");
	await unitCheck.getByRole("button", { name: "Fechar a conferência" }).click();
	await expect(unit).toBeFocused();
	expect(unitScroll.page).toBeGreaterThan(0);
	expect(await scrollOf(unit)).toEqual(unitScroll);

	const hall = towerA.getByRole("button", { name: "Hall, Hall padrão" }).nth(1);
	const hallScroll = await scrollOf(hall);
	await hall.click();
	const hallCheck = checkOf("Hall");
	await expect(hallCheck.getByText("Área comum · só leitura, nada aqui é salvo")).toBeVisible();
	await expect(hallCheck.getByText("Torre A › 3º andar › Hall")).toBeVisible();
	await checkShot("w8b-hall");
	await endShot(hallCheck, "w8b-hall-end", "Usa 1 da reserva. É área comum: não tem número de apartamento nem status de venda.");
	await page.goBack();
	await expect(hall).toBeFocused();
	await expect(page).toHaveURL(/\/structure\/new(\?step=5)?$/);
	await expect(page.getByText("Descartar o que você montou?")).toHaveCount(0);
	expect(await scrollOf(hall)).toEqual(hallScroll);

	const garage = preview.getByRole("button", { name: "Garagem, sem tipologia" });
	await garage.scrollIntoViewIfNeeded();
	const garageScroll = await scrollOf(garage);
	await garage.click();
	await expect(checkOf("Garagem").getByText("Da obra › Garagem")).toBeVisible();
	await checkOf("Garagem").getByRole("link", { name: "Prévia" }).click();
	await expect(garage).toBeFocused();
	if (!phone) expect(garageScroll.box).toBeGreaterThan(0);
	expect(await scrollOf(garage)).toEqual(garageScroll);
}
