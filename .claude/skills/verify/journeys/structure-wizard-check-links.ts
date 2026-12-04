export default async function structureWizardCheckLinks({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const [project] = await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = $2", ["Villa Toscana", "Construtora Horizonte"]);
	await page.goto(`/projects/${project.id}/structure/new`);
	await page.getByRole("textbox", { name: "Primeiro andar", exact: true }).fill("2");
	await page.getByRole("textbox", { name: "Último andar", exact: true }).fill("3");
	await page.getByRole("textbox", { name: "Finais", exact: true }).fill("01, 02");
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("combobox", { name: "Tipologia dos halls (opcional)" }).selectOption({ label: "Nova tipologia de área comum…" });
	await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Hall padrão");
	await page.getByRole("button", { name: "Criar", exact: true }).click();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	if (phone) await page.getByRole("button", { name: "Continuar · Áreas comuns" }).click();
	await page.getByLabel("Área comum da obra").fill("Garagem");
	await page.getByLabel("Área comum da obra").press("Enter");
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
	const towerA = preview.getByRole("list", { name: "Fachada da Torre A" });
	const checkOf = (name) => (phone ? page.getByRole("dialog", { name }) : page.getByRole("complementary", { name: "Conferência" }));
	const passo = (step) => (phone ? ` · passo ${step}` : "");
	const draft = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
	const settled = () => page.evaluate(() => Promise.allSettled(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished)));
	const linksIn = (check) =>
		check.evaluate((element) =>
			Object.fromEntries([...element.querySelectorAll("dt")].map((term) => [term.textContent, [...term.parentElement.querySelectorAll("button")].map((button) => button.textContent)])),
		);
	const checkShots = async (check, name, lastLink) => {
		await settled();
		if (!phone) return shot(name);
		await shot(name, { screenOnly: true });
		await check.evaluate((element) => element.scrollTo(0, element.scrollHeight));
		await expect(check.getByRole("button", { name: lastLink })).toBeInViewport({ ratio: 1 });
		await shot(`${name}-end`, { screenOnly: true });
	};
	const watchHighlight = () =>
		page.evaluate(() => {
			window.highlightLasted = new Promise((resolve) => {
				let shown;
				const watch = new MutationObserver((records) => {
					for (const { target } of records) {
						if (target.hasAttribute("data-highlight")) shown = performance.now();
						else if (shown !== undefined) {
							watch.disconnect();
							resolve(Math.round(performance.now() - shown));
						}
					}
				});
				watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-highlight"] });
			});
		});
	const back = async () => {
		if (!phone) return;
		await page.goBack();
		await expect(page.getByText("Passo 5 de 5")).toBeVisible();
		await expect(page).toHaveURL(/\/structure\/new\?step=5$/);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await expect(page.getByText("Descartar o que você montou?")).toHaveCount(0);
	};
	const follow = async ({ from, open, link, row = 0, step, title, target, name }) => {
		const before = await draft();
		await open.click();
		const check = checkOf(from);
		await check.getByRole("button", { name: `${link}${passo(step)}`, exact: true }).nth(row).click();
		await expect(check).toHaveCount(0);
		const focused = page.locator(":focus");
		await expect(focused).toHaveAttribute("data-highlight", "");
		await target(focused);
		await expect(focused).toBeInViewport();
		if (phone) await expect(page.getByText(`Passo ${step} de 5`)).toBeVisible();
		if (phone) await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
		await settled();
		const style = await focused.evaluate((element) => ({ boxShadow: getComputedStyle(element).boxShadow, background: getComputedStyle(element).backgroundColor }));
		if (name) await shot(name, { screenOnly: true });
		expect(await draft()).toBe(before);
		await back();
		return style;
	};

	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	const unit = towerA.getByRole("button", { name: "201, Tipologia A" });
	await unit.click();
	const unitCheck = checkOf("201");
	expect(await linksIn(unitCheck)).toEqual({
		Caminho: [`Mudar na faixa 1 da Torre A${passo(1)}`],
		Tipologia: [`Mudar na regra 1${passo(3)}`],
		Cômodos: [`Mudar na Tipologia A${passo(3)}`],
		Disciplinas: [`Mudar em Disciplinas${passo(4)}`],
		Reserva: [],
	});
	await checkShots(unitCheck, "w8-201-links", `Mudar em Disciplinas${passo(4)}`);
	await unitCheck.getByRole("button", { name: "Fechar a conferência" }).click();

	const hall = towerA.getByRole("button", { name: "Hall, Hall padrão" }).first();
	await hall.click();
	const hallCheck = checkOf("Hall");
	expect(await linksIn(hallCheck)).toEqual({
		Caminho: [`Mudar na Torre A${passo(1)}`],
		Tipologia: [`Mudar na Torre A${passo(1)}`],
		Cômodos: [`Mudar na tipologia Hall padrão${passo(3)}`],
		Disciplinas: [`Mudar em Disciplinas${passo(4)}`],
		Reserva: [],
	});
	await checkShots(hallCheck, "w8b-hall-links", `Mudar em Disciplinas${passo(4)}`);
	await hallCheck.getByRole("button", { name: "Fechar a conferência" }).click();

	const ring = await follow({ from: "201", open: unit, link: "Mudar na faixa 1 da Torre A", step: 1, title: "Torres e andares", name: "range-highlighted", target: (focused) => expect(focused).toHaveAccessibleName("Faixa 1") });
	expect(ring.boxShadow).toContain("rgb(0, 104, 240) 0px 0px 0px 2px");
	await follow({ from: "Hall", open: hall, link: "Mudar na Torre A", step: 1, title: "Torres e andares", target: (focused) => expect(focused.getByRole("textbox", { name: "Nome", exact: true })).toHaveValue("Torre A") });
	await follow({ from: "Hall", open: hall, link: "Mudar na Torre A", row: 1, step: 1, title: "Torres e andares", target: (focused) => expect(focused.getByRole("textbox", { name: "Nome", exact: true })).toHaveValue("Torre A") });
	await follow({ from: "Garagem", open: preview.getByRole("button", { name: "Garagem, sem tipologia" }), link: "Mudar em Áreas comuns", step: 2, title: "Áreas comuns", name: "areas-highlighted", target: (focused) => expect(focused.getByText("Da obra", { exact: true })).toBeVisible() });
	await follow({ from: "201", open: unit, link: "Mudar na regra 1", step: 3, title: "Tipologias", name: "rule-highlighted", target: (focused) => expect(focused).toHaveAccessibleName("Regra 1") });
	await follow({ from: "201", open: unit, link: "Mudar na Tipologia A", step: 3, title: "Tipologias", target: (focused) => expect(focused.getByRole("textbox", { name: "Nome da tipologia" })).toHaveValue("Tipologia A") });
	await follow({ from: "Hall", open: hall, link: "Mudar na tipologia Hall padrão", step: 3, title: "Tipologias", target: (focused) => expect(focused.getByRole("textbox", { name: "Nome da tipologia" })).toHaveValue("Hall padrão") });
	await follow({ from: "201", open: unit, link: "Mudar em Disciplinas", step: 4, title: "Disciplinas", name: "disciplines-highlighted", target: (focused) => expect(focused.getByText("Hidráulica", { exact: true })).toBeVisible() });

	await watchHighlight();
	await unit.click();
	await checkOf("201").getByRole("button", { name: `Mudar na faixa 1 da Torre A${passo(1)}` }).click();
	const lasted = await page.evaluate(() => window.highlightLasted);
	expect(lasted).toBeGreaterThanOrEqual(1450);
	expect(lasted).toBeLessThanOrEqual(1700);
	await expect(page.locator(":focus")).toHaveAccessibleName("Faixa 1");
	await back();

	if (phone) {
		const dialogAnimations = (run) =>
			page.evaluate((method) => {
				for (const element of document.querySelectorAll('[data-slot="dialog-content"], [data-slot="dialog-overlay"]')) {
					for (const animation of element.getAnimations()) animation[method]();
				}
			}, run);
		await unit.click();
		const fading = checkOf("201");
		const stale = fading.getByRole("button", { name: `Mudar na regra 1${passo(3)}` });
		const at = await stale.boundingBox();
		await stale.evaluate((element) => element.addEventListener("click", () => (window.staleLinkPressed = true)));
		await fading.getByRole("button", { name: "Fechar a conferência" }).click();
		await page.waitForFunction(() => document.querySelector('[data-slot="dialog-content"][data-state="closed"]') !== null, undefined, { polling: "raf" });
		await dialogAnimations("pause");
		await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
		expect(await page.evaluate(() => window.staleLinkPressed)).toBe(true);
		await dialogAnimations("finish");
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await unit.click();
		await checkOf("201").getByRole("button", { name: "Fechar a conferência" }).click();
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
		await expect(page.getByText("Passo 5 de 5")).toBeVisible();
		await expect(page.locator("[data-highlight]")).toHaveCount(0);
	}

	await page.emulateMedia({ reducedMotion: "reduce" });
	const still = await follow({ from: "201", open: unit, link: "Mudar na regra 1", step: 3, title: "Tipologias", target: (focused) => expect(focused).toHaveCSS("transition-duration", "0s") });
	expect(still.boxShadow).toContain("rgb(0, 104, 240) 0px 0px 0px 2px");
	await page.emulateMedia({ reducedMotion: "no-preference" });

	const rulesBlock = async (focused) => {
		await expect(focused.getByText("Onde se aplica", { exact: true })).toBeVisible();
		await expect(focused.getByRole("textbox", { name: "Nome da tipologia" })).toHaveCount(0);
	};
	const unruled = preview.getByRole("list", { name: "Fachada da Torre B" }).getByRole("button", { name: "201, sem tipologia" });
	await unruled.click();
	await expect(checkOf("201").getByText("Sem tipologia.", { exact: true })).toBeVisible();
	await expect(checkOf("201").getByText("Sem cômodo.", { exact: true })).toBeVisible();
	await checkOf("201").getByRole("button", { name: "Fechar a conferência" }).click();
	await follow({ from: "201", open: unruled, link: "Mudar em Onde se aplica", step: 3, title: "Tipologias", name: "rules-highlighted", target: rulesBlock });

	if (phone) {
		await unit.click();
		await checkOf("201").getByRole("button", { name: `Mudar na regra 1${passo(3)}` }).click();
	}
	await page.getByRole("button", { name: "Regra", exact: true }).click();
	await expect(page.getByRole("group", { name: "Regra 2" })).toBeVisible();
	if (phone) await back();
	const conflict = towerA.getByRole("button", { name: "201, regras em conflito" });
	await follow({ from: "201", open: conflict, link: "Mudar em Onde se aplica", step: 3, title: "Tipologias", target: rulesBlock });
}
