const SETTLE_LIMIT_MS = 5_000;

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

function toolkit({ page, shot: rawShot, note, expect, query, device }) {
	const phone = device === "phone";
	const settle = async () => {
		const unfinished = await page.evaluate(async (limit) => {
			const finite = document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
			const finished = Promise.allSettled(finite.map((animation) => animation.finished)).then(() => []);
			const late = new Promise((resolve) => setTimeout(resolve, limit)).then(() =>
				finite
					.filter((animation) => animation.playState === "running" || animation.playState === "paused")
					.map((animation) => {
						const target = animation.effect?.target;
						const slot = target?.dataset?.slot ? `[data-slot=${target.dataset.slot}]` : "";
						return `${animation.animationName ?? animation.transitionProperty ?? "animation"} ${animation.playState} on ${target ? target.tagName.toLowerCase() + slot : "no target"}`;
					}),
			);
			return Promise.race([finished, late]);
		}, SETTLE_LIMIT_MS);
		if (unfinished.length > 0) note(`animations still unfinished after ${SETTLE_LIMIT_MS} ms, capturing anyway: ${unfinished.join("; ")}`);
	};
	const shot = async (name, options) => {
		await settle();
		return rawShot(name, options);
	};
	const endOfStep = async (name, ready) => {
		if (!phone) return;
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		await ready?.();
		await shot(`${name}-end`, { screenOnly: true });
	};
	const capture = async (name, ready) => {
		await shot(name);
		await endOfStep(name, ready);
	};
	const continueTo = async (...steps) => {
		if (phone) for (const step of steps) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	};
	const backTo = async (steps) => {
		if (phone) for (let back = 0; back < steps; back++) await page.getByRole("button", { name: "Voltar" }).click();
	};
	const field = (name, at = 0) => page.getByRole("textbox", { name, exact: true }).nth(at);
	const fillRange = async ({ first, last, finals }, at = 0) => {
		if (first !== undefined) await field("Primeiro andar", at).fill(first);
		await field("Último andar", at).fill(last);
		await field("Finais", at).fill(finals);
	};
	const addArea = async (label, name) => {
		await page.getByLabel(label).fill(name);
		await page.getByLabel(label).press("Enter");
	};
	const addRoom = async (at, room) => {
		await page.getByLabel("Novo cômodo").nth(at).fill(room);
		await page.getByLabel("Novo cômodo").nth(at).press("Enter");
	};
	const projectId = async (name, org = "Construtora Horizonte") =>
		(await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = $2", [name, org]))[0].id;
	const towerId = async (project, name) => (await query("SELECT id FROM location WHERE project_id = $1 AND type = 'tower' AND name = $2", [project, name]))[0].id;
	const leave = async (withDraft = true) => {
		await page.getByRole("link", { name: "BluPrint, obras", exact: true }).click();
		if (withDraft) await page.getByRole("alertdialog", { name: "Descartar o que você montou?" }).getByRole("button", { name: "Descartar", exact: true }).click();
		await expect(page).toHaveURL("/projects");
	};
	const openWizard = (project, search = "") => page.goto(`/projects/${project}/structure/new${search}`);
	const previewPane = () => (phone ? page.getByRole("main") : page.getByRole("complementary", { name: "Prévia" }));
	const checkOf = (name) => (phone ? page.getByRole("dialog", { name }) : page.getByRole("complementary", { name: "Conferência" }));
	return { page, note, expect, query, phone, settle, shot, endOfStep, capture, continueTo, backTo, field, fillRange, addArea, addRoom, projectId, towerId, leave, openWizard, previewPane, checkOf };
}

async function reserveOverForAdminWithoutUnits({ page, expect, capture, continueTo, fillRange, projectId }) {
	const jardins = await projectId("Residencial Jardins", "Vértice Engenharia");
	await page.goto(`/projects/${jardins}/structure/new`);
	await expect(page).toHaveURL(`/projects/${jardins}`);
	const ipe = await projectId("Torre Ipê", "Vértice Engenharia");
	await page.goto(`/projects/${ipe}/structure/new`);
	await expect(page.getByRole("heading", { level: 1, name: "Montar estrutura" })).toBeVisible();
	await fillRange({ first: "1", last: "31", finals: "01, 04" });
	await continueTo("Áreas comuns", "Tipologias", "Disciplinas", "Prévia");
	await expect(page.getByText("Faltam 5 unidades na reserva")).toBeVisible();
	await expect(page.getByText(/^Esta estrutura usa\s125 e a obra ainda tem\s120\./)).toBeVisible();
	await expect(page.getByRole("button", { name: "Alterar reserva" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Criar estrutura" })).toBeDisabled();
	await capture("w10b-reserve-over-admin");
}

async function ruleTowers({ page, expect, shot, endOfStep, capture, continueTo, backTo, field, fillRange, projectId, leave, openWizard }) {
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

	await openWizard(await projectId("Edifício Pátio Central"));
	await expect(page.getByRole("heading", { level: 1, name: "Montar estrutura" })).toBeVisible();
	await fillRange({ first: "1", last: "2", finals: "01, 02" });
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await fillRange({ last: "5", finals: "01, 04" }, 1);
	await field("Finais", 1).blur();
	await continueTo("Áreas comuns", "Tipologias");

	await expect(towersButton).toContainText("Torre A");
	await expect(rule.getByText("4 unidades")).toBeVisible();
	await expect(rule.getByRole("combobox", { name: "Torre da regra 1" })).toHaveCount(0);
	await towersButton.click();
	await expect(menu).toBeVisible();
	await expect(menu.getByRole("menuitemcheckbox")).toHaveText(["Todas as torres", "Torre A", "Torre B"]);
	await expect(menu.getByText("Uma torre criada depois não entra nesta regra.")).toBeVisible();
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
	await capture("w5d-all-towers");

	await rule.getByRole("button", { name: "Finais da regra 1" }).click();
	await page.getByRole("menuitemcheckbox", { name: "Todos os finais", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(towersButton).toContainText("Todas as torres");
	await expect(rule.getByText("24 unidades")).toBeVisible();

	await backTo(2);
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await continueTo("Áreas comuns", "Tipologias");
	await expect(towersButton).toContainText("Torre A e Torre B");
	await expect(rule.getByText("24 unidades")).toBeVisible();
	await capture("w5d-tower-created-later");

	await tick("Torre A", "Torre B");
	await expect(towersButton).toContainText("Nenhuma torre");
	await expect(rule.getByText("Escolha ao menos uma torre.")).toBeVisible();
	await expect(rule.getByText("0 unidades")).toBeVisible();
	await capture("w5d-no-tower");
	await leave();
}

async function ruleConflicts({ page, expect, capture, continueTo, field, fillRange, projectId, leave, openWizard }) {
	await openWizard(await projectId("Edifício Pátio Central"));
	await fillRange({ first: "1", last: "5", finals: "01, 02, 03, 04" });
	await page.getByRole("button", { name: "Faixa", exact: true }).click();
	await fillRange({ last: "10", finals: "01, 02" }, 1);
	await field("Finais", 1).blur();
	await continueTo("Áreas comuns", "Tipologias");
	await page.getByRole("button", { name: "Nova tipologia", exact: true }).click();
	await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Tipologia B");
	await page.getByRole("button", { name: "Criar", exact: true }).click();
	await page.getByRole("button", { name: "Regra", exact: true }).click();
	await page.getByRole("combobox", { name: "Tipologia da regra 2" }).selectOption({ label: "Tipologia B" });
	await page.getByRole("button", { name: "Finais da regra 2" }).click();
	await page.getByRole("menuitemcheckbox", { name: "02", exact: true }).click();
	await page.getByRole("menuitemcheckbox", { name: "03", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(page.getByRole("menu", { name: "Finais da regra 2" })).toHaveCount(0);
	await expect(page.getByText("Regras 1 e 2 pegam as mesmas 15 unidades.")).toBeVisible();
	await expect(page.getByRole("group", { name: "Regra 1" }).getByText("Conflito com a regra 2")).toBeVisible();
	await expect(page.getByRole("group", { name: "Regra 2" }).getByText("Conflito com a regra 1")).toBeVisible();
	await capture("w5b-rules");
	await page.getByRole("button", { name: "Ver na prévia" }).click();
	await expect(page.getByRole("heading", { level: 2, name: "Prévia" })).toBeFocused();
	await expect(page.getByRole("button", { name: "503, regras em conflito" })).toBeVisible();
	await expect(page.getByRole("button", { name: "603, regras em conflito" })).toHaveCount(0);
	await capture("w5b-preview");
	await leave();
}

async function previewAreas({ page, expect, phone, capture, continueTo, fillRange, addArea, projectId, leave, openWizard, previewPane }) {
	await openWizard(await projectId(phone ? "Galpão Logístico Sul" : "Villa Toscana"));
	await fillRange({ first: "1", last: "2", finals: "01, 02" });
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await continueTo("Áreas comuns");
	for (const area of ["Guarita", "Piscina", "Salão de festas", "Academia", "Churrasqueira", "Playground"]) await addArea("Área comum da obra", area);
	await addArea("Área comum de cada torre", "Salão de festas");
	await continueTo("Tipologias", "Disciplinas", "Prévia");
	const preview = previewPane();
	await expect(preview.getByText("Da torre", { exact: true })).toHaveCount(2);
	await expect(preview.getByText("Da obra", { exact: true })).toBeVisible();
	const areaTags = preview.locator("li").filter({ has: page.getByText(/^Da (torre|obra)$/) }).locator(":scope > span:last-child > button");
	await expect(areaTags).toHaveCount(8);
	expect(await areaTags.evaluateAll((tags) => tags.filter((tag) => tag.scrollWidth > tag.clientWidth).map((tag) => tag.textContent))).toEqual([]);
	await capture("w7-preview");
	await leave();
}

async function disciplinesStep({ page, expect, phone, capture, continueTo, field, fillRange, projectId, towerId, leave, openWizard }) {
	const listed = async (name) => {
		await expect(page.getByText("Hidráulica", { exact: true })).toBeVisible();
		await capture(name);
	};
	await openWizard(await projectId("Residencial Jequitibá"));
	if (phone) {
		await fillRange({ first: "1", last: "2", finals: "01" });
		await continueTo("Áreas comuns", "Tipologias", "Disciplinas");
	}
	await listed("mount-disciplines");
	await leave(phone);
	const jardins = await projectId("Residencial Jardins");
	await openWizard(jardins, `?tower=${await towerId(jardins, "Torre B")}`);
	if (phone) {
		await field("Último andar").fill("11");
		await field("Finais").fill("01");
		await continueTo("Tipologias");
		await page.getByRole("button", { name: "Tirar a regra 2" }).click();
		await continueTo("Disciplinas");
	} else await page.getByRole("heading", { name: "Disciplinas", exact: true }).scrollIntoViewIfNeeded();
	await listed("add-floors-disciplines");
	await leave(phone);
}

async function newDiscipline({ page, expect, phone, shot, capture, continueTo, fillRange, projectId, leave, openWizard }) {
	await openWizard(await projectId("Residencial Jequitibá"));
	if (phone) {
		await fillRange({ first: "1", last: "2", finals: "01" });
		await continueTo("Áreas comuns", "Tipologias", "Disciplinas");
	}
	const newButton = page.getByRole("button", { name: "Nova disciplina" });
	const dialog = page.getByRole("dialog", { name: "Nova disciplina" });
	const nameField = dialog.getByLabel("Nome");
	const everywhere = dialog.getByRole("radio", { name: "Em todas as unidades e áreas comuns" });
	const whereOn = dialog.getByRole("radio", { name: "Só onde for ligada" });
	const create = dialog.getByRole("button", { name: "Criar" });
	const limit = page.getByText("Esta obra já tem 10 disciplinas extras, o máximo.");
	const requests = [];
	const sent = (request) => {
		if (request.method() !== "GET" && request.url().includes("/api/")) requests.push(request.url());
	};
	page.on("request", sent);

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
	await expect(page.getByRole("listitem").filter({ hasText: "Gesso" }).getByText("Em todas as unidades e áreas comuns")).toBeVisible();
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
	page.off("request", sent);
	expect(requests).toEqual([]);
	await leave();
}

async function adjustments({ page, expect, phone, shot, capture, continueTo, fillRange, projectId, leave, openWizard }) {
	await openWizard(await projectId("Residencial Jequitibá"));
	await fillRange({ first: "1", last: "3", finals: "01, 02" });
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).check();
	await continueTo("Áreas comuns", "Tipologias", "Disciplinas");
	await expect(page.getByText("Hidráulica", { exact: true }).first()).toBeVisible();
	await page.getByRole("button", { name: "Ajustar disciplinas" }).click();
	const batch = page.getByRole("dialog", { name: "Disciplinas em lote" });
	await batch.getByLabel("Andar", { exact: true }).selectOption({ label: "2º andar" });
	await batch.getByRole("checkbox", { name: "Hidráulica" }).click();
	await expect(batch.getByRole("button", { name: "Aplicar a 3 locais" })).toBeEnabled();
	await batch.getByRole("heading", { name: "Disciplinas em lote" }).click();
	await shot("batch-open");
	await batch.getByRole("button", { name: "Aplicar a 3 locais" }).click();
	await expect(batch).toBeHidden();
	await expect(page.getByText("2º andar, Torre A · 3 locais")).toBeVisible();
	await expect(page.getByText("Desliga Hidráulica.", { exact: true })).toBeVisible();
	await capture("adjustment-row");

	await page.route("**/api/projects/*/disciplines", (route) => route.abort());
	await page.reload();
	await expect(page.getByText("2º andar, Torre A · 3 locais")).toBeVisible();
	const toLastStep = page.getByRole("button", { name: /^Continuar · / });
	while (await toLastStep.count()) await toLastStep.click();
	await page.getByRole("button", { name: "Criar estrutura" }).click();
	if (phone) {
		await expect(page.getByRole("heading", { level: 2, name: "Disciplinas" })).toBeVisible();
		while (await toLastStep.count()) await toLastStep.click();
	}
	await expect(page.getByText("Não foi possível carregar as disciplinas. Confira sua conexão e tente de novo.").last()).toBeVisible({ timeout: 30_000 });
	await capture("held-failure");
	await page.unroute("**/api/projects/*/disciplines");
	await leave();
}

async function fillCheckDraft({ page, continueTo, fillRange, addArea, addRoom }, { last, towerArea }) {
	await fillRange({ first: "2", last, finals: "01, 02" });
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("combobox", { name: "Tipologia dos halls (opcional)" }).selectOption({ label: "Nova tipologia de área comum…" });
	await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Hall padrão");
	await page.getByRole("button", { name: "Criar", exact: true }).click();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await continueTo("Áreas comuns");
	await addArea("Área comum da obra", "Garagem");
	if (towerArea) await addArea("Área comum de cada torre", towerArea);
	await continueTo("Tipologias");
	for (const room of ["Sala", "Cozinha", "Quarto"]) await addRoom(0, room);
	await addRoom(1, "Circulação");
	await continueTo("Disciplinas", "Prévia");
}

async function check(kit) {
	const { page, expect, phone, shot, capture, projectId, leave, openWizard, previewPane, checkOf } = kit;
	await openWizard(await projectId("Villa Toscana"));
	await fillCheckDraft(kit, { last: "4", towerArea: "Salão de festas" });
	const preview = previewPane();
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await capture("w8-preview", () =>
		expect.poll(() => unpaintedFacadeRowsOnScreen(preview), { message: "façade rows on screen are painted before w8-preview-end" }).toBe(0),
	);
	const towerA = preview.getByRole("list", { name: "Fachada da Torre A" });
	const scrollOf = (cell) =>
		cell.evaluate((element) => {
			let box = element.parentElement;
			while (box && !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
			return { page: window.scrollY, box: box ? box.scrollTop : null };
		});
	const endShot = async (open, name, lastRow) => {
		if (!phone) return;
		await open.evaluate((element) => element.scrollTo(0, element.scrollHeight));
		await expect(open.getByText(lastRow, { exact: true })).toBeInViewport({ ratio: 1 });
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
	await shot("w8-201", { screenOnly: phone });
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
	await shot("w8b-hall", { screenOnly: phone });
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
	await leave();
}

async function checkLinks(kit) {
	const { page, expect, phone, settle, shot, projectId, leave, openWizard, previewPane, checkOf } = kit;
	await openWizard(await projectId("Villa Toscana"));
	await fillCheckDraft(kit, { last: "3" });
	const preview = previewPane();
	const towerA = preview.getByRole("list", { name: "Fachada da Torre A" });
	const passo = (step) => (phone ? ` · passo ${step}` : "");
	const draft = () => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));
	const linksIn = (open) =>
		open.evaluate((element) =>
			Object.fromEntries([...element.querySelectorAll("dt")].map((term) => [term.textContent, [...term.parentElement.querySelectorAll("button")].map((button) => button.textContent)])),
		);
	const checkShots = async (open, name, lastLink) => {
		if (!phone) return shot(name);
		await shot(name, { screenOnly: true });
		await open.evaluate((element) => element.scrollTo(0, element.scrollHeight));
		await expect(open.getByRole("button", { name: lastLink })).toBeInViewport({ ratio: 1 });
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
		const opened = checkOf(from);
		await opened.getByRole("button", { name: `${link}${passo(step)}`, exact: true }).nth(row).click();
		await expect(opened).toHaveCount(0);
		const focused = page.locator(":focus");
		await expect(focused).toHaveAttribute("data-highlight", "");
		await target(focused);
		await expect(focused).toBeInViewport();
		if (phone) await expect(page.getByText(`Passo ${step} de 5`)).toBeVisible();
		if (phone) await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
		await settle();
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
	await leave();
}

async function marking({ page, expect, query, phone, settle, shot, capture, continueTo, fillRange, addArea, projectId, openWizard, previewPane }) {
	const project = await projectId(phone ? "Residencial Ipê Amarelo" : "Edifício Maré Alta");
	await openWizard(project);
	await fillRange({ first: "2", last: "3", finals: "01, 02" });
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await continueTo("Áreas comuns");
	await addArea("Área comum da obra", "Garagem");
	await addArea("Área comum de cada torre", "Salão de festas");
	await continueTo("Tipologias", "Disciplinas");
	await page.getByRole("button", { name: "Nova disciplina" }).click();
	const newDiscipline = page.getByRole("dialog", { name: "Nova disciplina" });
	await newDiscipline.getByRole("textbox", { name: "Nome" }).fill("Piscina");
	await newDiscipline.getByRole("radio", { name: /Só onde for ligada/ }).click();
	await newDiscipline.getByRole("button", { name: "Criar" }).click();
	await expect(newDiscipline).toBeHidden();
	await continueTo("Prévia");

	const preview = previewPane();
	const barAndRowsReady = async () => {
		await expect(preview.getByRole("button", { name: /^(Marcar locais|Cancelar)$/ })).toBeInViewport();
		await expect.poll(() => unpaintedFacadeRowsOnScreen(preview), { message: "façade rows on screen are painted before the end-of-scroll capture" }).toBe(0);
	};
	const garage = preview.getByRole("list", { name: "Áreas comuns da obra" }).getByRole("button", { name: /^Garagem,/ });
	const party = preview.getByRole("list", { name: "Fachada da Torre A" }).getByRole("button", { name: /^Salão de festas,/ });
	const unit = preview.getByRole("list", { name: "Fachada da Torre A" }).getByRole("button", { name: /^201,/ });
	const opened = phone ? page.getByRole("dialog", { name: "201" }) : page.getByRole("complementary", { name: "Conferência" });
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await capture("w7b-idle", barAndRowsReady);
	await unit.click();
	await expect(opened.getByText("Unidade · só leitura, nada aqui é salvo")).toBeVisible();
	await opened.getByRole("button", { name: "Fechar a conferência" }).click();
	await expect(opened).toBeHidden();

	await preview.getByRole("button", { name: "Marcar locais" }).click();
	await expect(preview.getByText("Toque para marcar.")).toBeVisible();
	await expect(preview.getByRole("button", { name: "Disciplinas", exact: true })).toHaveCount(0);
	await unit.click();
	await expect(preview.getByText("1 marcado")).toBeVisible();
	await garage.click();
	await party.click();
	await expect(preview.getByText("3 marcados")).toBeVisible();
	await expect(opened).toBeHidden();
	await party.click();
	await expect(preview.getByText("2 marcados")).toBeVisible();
	await expect(party).toHaveAccessibleName("Salão de festas, sem tipologia");
	await party.click();
	await expect(preview.getByText("3 marcados")).toBeVisible();
	await preview.getByRole("button", { name: "Cancelar" }).click();
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await expect(preview.getByRole("button", { name: /, marcado$/ })).toHaveCount(0);
	await expect(preview.getByRole("button", { name: "Disciplinas", exact: true })).toHaveCount(0);

	await preview.getByRole("button", { name: "Marcar locais" }).click();
	await garage.click();
	await party.click();
	await expect(preview.getByText("2 marcados")).toBeVisible();
	await expect(garage).toHaveAccessibleName("Garagem, sem tipologia, marcado");
	await expect(party).toHaveAccessibleName("Salão de festas, sem tipologia, marcado");
	await capture("w7b-marked", barAndRowsReady);

	const disciplines = preview.getByRole("button", { name: "Disciplinas", exact: true });
	const batch = page.getByRole("dialog", { name: "Disciplinas em lote" });
	await disciplines.click();
	await expect(batch.getByRole("radio", { name: "Marcados (2)" })).toBeChecked();
	await expect(batch.getByText("Os 2 locais marcados na prévia.")).toBeVisible();
	await batch.getByRole("checkbox", { name: "Piscina" }).click();
	await batch.getByRole("heading", { name: "Disciplinas em lote" }).click();
	await settle();
	await shot("w7b-batch");
	await batch.getByRole("button", { name: "Cancelar" }).click();
	await expect(batch).toBeHidden();
	await expect(preview.getByText("2 marcados")).toBeVisible();
	await expect(garage).toHaveAccessibleName("Garagem, sem tipologia, marcado");

	await disciplines.click();
	await batch.getByRole("checkbox", { name: "Piscina" }).click();
	await batch.getByRole("button", { name: "Aplicar a 2 locais" }).click();
	await expect(batch).toBeHidden();
	await expect(preview.getByText("Toque para marcar.")).toBeVisible();
	await expect(garage).toHaveAccessibleName("Garagem, sem tipologia");
	await capture("w7b-applied", barAndRowsReady);

	if (phone) await page.getByRole("button", { name: "Voltar" }).click();
	await expect(page.getByText("Garagem e Salão de festas · 2 locais")).toBeVisible();
	await expect(page.getByText("Liga Piscina.", { exact: true })).toBeVisible();
	if (phone) {
		await shot("w7b-adjustment-row");
		await continueTo("Prévia");
		await expect(preview.getByText("Toque para marcar.")).toBeVisible();
	}

	await unit.click();
	await expect(preview.getByText("1 marcado")).toBeVisible();
	if (phone) {
		await page.getByRole("button", { name: "Voltar" }).click();
		await continueTo("Prévia");
		await expect(preview.getByText("1 marcado")).toBeVisible();
		await expect(unit).toHaveAccessibleName(/^201, .*, marcado$/);
	}
	await page.reload();
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await expect(preview.getByRole("button", { name: /, marcado$/ })).toHaveCount(0);
	if (phone) await page.getByRole("button", { name: "Voltar" }).click();
	await expect(page.getByText("Garagem e Salão de festas · 2 locais")).toBeVisible();
	await continueTo("Prévia");

	await page.getByRole("button", { name: "Criar estrutura" }).click();
	await expect(page).toHaveURL(new RegExp(`/projects/${project}$`));
	const receivers = await query(
		"SELECT l.name AS location, parent.name AS parent, ld.applies FROM location_discipline ld JOIN location l ON l.id = ld.location_id LEFT JOIN location parent ON parent.id = l.parent_id JOIN discipline d ON d.id = ld.discipline_id WHERE ld.project_id = $1 AND d.name = 'Piscina' ORDER BY l.name",
		[project],
	);
	expect(receivers).toEqual([
		{ location: "Garagem", parent: null, applies: true },
		{ location: "Salão de festas", parent: "Torre A", applies: true },
	]);
}

async function disciplineRefusals({ page, expect, query, phone, capture, continueTo, fillRange, projectId, openWizard }) {
	const project = await projectId(phone ? "Condomínio Recanto Verde" : "Edifício Solar do Campo");
	const unitsOf = async () => (await query("SELECT count(*)::int AS n FROM location WHERE project_id = $1 AND type = 'unit'", [project]))[0].n;
	const createElsewhere = async (name) => {
		const answer = await page.request.post(`/api/projects/${project}/disciplines`, { data: { id: crypto.randomUUID(), name, appliesEverywhere: false } });
		expect(answer.status()).toBe(201);
	};
	const dialog = page.getByRole("dialog", { name: "Nova disciplina" });
	const addToDraft = async (name) => {
		await page.getByRole("button", { name: "Nova disciplina" }).click();
		await dialog.getByLabel("Nome").fill(name);
		await dialog.getByRole("radio", { name: "Em todas as unidades e áreas comuns" }).click();
		await dialog.getByRole("button", { name: "Criar" }).click();
		await expect(dialog).toHaveCount(0);
	};
	const send = async (button) => {
		await continueTo("Prévia");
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

	await openWizard(project);
	await fillRange({ first: "1", last: "2", finals: "01" });
	await continueTo("Áreas comuns", "Tipologias", "Disciplinas");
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

	const [tower] = await query("SELECT id FROM location WHERE project_id = $1 AND type = 'tower'", [project]);
	await openWizard(project, `?tower=${tower.id}`);
	await expect(page.getByRole("textbox", { name: "Do andar", exact: true })).toHaveValue("3");
	await fillRange({ last: "3", finals: "01" });
	await continueTo("Tipologias", "Disciplinas");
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

async function oneTower({ page, expect, query, phone, shot, capture, continueTo, backTo, field, fillRange, addArea, addRoom, projectId }) {
	const range = (n) => page.getByRole("region", { name: `Faixa ${n}` });
	const name = phone ? "Galpão Logístico Sul" : "Villa Toscana";
	const reserve = phone ? 20 : 40;
	const target = await projectId(name);
	await page.goto(`/projects/${target}`);
	await page.getByRole("link", { name: "Montar estrutura" }).click();
	await expect(page).toHaveURL(`/projects/${target}/structure/new`);
	await expect(page.getByText(`${name} · nada é salvo antes de criar`)).toBeVisible();
	await expect(page.getByRole("checkbox", { name: "Hall em cada andar" })).not.toBeChecked();
	await expect(page.getByText("Total: 0 unidades em 0 andares")).toBeVisible();
	await capture("w1-open");

	await page.getByRole("button", { name: phone ? "Continuar · Áreas comuns" : "Criar estrutura" }).click();
	await expect(page.getByText("Informe os finais desta faixa.")).toBeVisible();
	await expect(field("Primeiro andar")).toBeFocused();
	await shot("w5-validation");

	await fillRange({ first: "2", last: "10", finals: "01, 02" });
	await page.getByRole("button", { name: "Faixa", exact: true }).click();
	await expect(field("Primeiro andar", 1)).toHaveValue("11");
	await fillRange({ last: "17", finals: "01" }, 1);
	await expect(range(1).getByText("18 unidades · 9 andares · finais 01 e 02")).toBeVisible();
	await expect(range(2).getByText("7 unidades · 7 andares · final 01")).toBeVisible();
	await expect(page.getByText("Total: 25 unidades em 16 andares")).toBeVisible();
	await shot("w2-ranges");

	await page.getByRole("radio", { name: "1A, 1B" }).click();
	await expect(field("Finais")).toHaveValue("A, B");
	await shot("w2b-letters");
	await page.getByRole("radio", { name: "101, 102" }).click();
	await expect(field("Finais")).toHaveValue("01, 02");

	await field("Primeiro andar", 1).fill("10");
	await expect(range(2).getByText("O 10º andar já está na faixa 1. Cada andar fica numa faixa só.")).toBeVisible();
	await expect(page.getByText("Total: 0 unidades em 0 andares")).toBeVisible();
	await shot("w9-overlap");
	await field("Primeiro andar", 1).fill("11");

	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("button", { name: "Faixa", exact: true }).click();
	await field("Último andar", 2).fill("18");
	await range(3).getByRole("checkbox", { name: "Andares sem unidades" }).click();
	await expect(range(3).getByText("0 unidades · 1 andar")).toBeVisible();
	await expect(range(3).getByRole("textbox", { name: "Finais" })).toHaveCount(0);
	await capture("w2-no-units");

	await continueTo("Áreas comuns");
	await addArea("Área comum da obra", "Guarita");
	await expect(page.getByRole("button", { name: "Tirar Guarita" })).toBeVisible();
	await capture("w2-areas");
	await continueTo("Tipologias");
	await addRoom(0, "Sala");
	await expect(page.getByRole("button", { name: "Tirar Sala" })).toBeVisible();
	await addRoom(0, "Sála");
	await expect(page.getByText("Esse cômodo já está na tipologia.")).toBeVisible();
	await capture("w3-typologies");

	await page.getByRole("button", { name: "Regra", exact: true }).click();
	const second = page.getByRole("group", { name: "Regra 2" });
	await second.getByRole("button", { name: "Finais da regra 2" }).click();
	await expect(page.getByRole("menuitemcheckbox", { name: "Todos os finais" })).toBeChecked();
	await shot("w5-finals-menu", { screenOnly: true });
	await page.getByRole("menuitemcheckbox", { name: "01", exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(second.getByRole("button", { name: "Finais da regra 2" })).toContainText("01");
	await second.getByRole("combobox", { name: "Do andar da regra 2" }).selectOption({ label: "2º" });
	await second.getByRole("combobox", { name: "Até o andar da regra 2" }).selectOption({ label: "5º" });
	await expect(page.getByRole("group", { name: "Regra 1" }).getByText("Regra 1 · Tipologia A")).toBeVisible();
	await expect(second.getByText("4 unidades")).toBeVisible();
	await capture("w5-rules");
	await continueTo("Disciplinas", "Prévia");
	await expect(page.getByText("Regras em conflito")).toBeVisible();
	await expect(page.getByRole("alert").getByText("Ver regras")).toBeVisible();
	await expect(page.getByRole("button", { name: "Criar estrutura" })).toBeDisabled();
	await capture("w5c-conflict");
	await page.getByRole("button", { name: "Ver regras" }).click();
	await expect(page.getByRole("group", { name: "Regra 1" })).toBeFocused();
	await page.getByRole("button", { name: "Tirar a regra 2" }).click();
	await expect(page.getByRole("group", { name: "Regra 2" })).toHaveCount(0);
	await continueTo("Disciplinas", "Prévia");
	await expect(page.getByText(`Faltam ${44 - reserve} unidades na reserva`)).toBeVisible();
	await expect(page.getByText(`Esta estrutura usa 44 de ${reserve} reservadas.`)).toBeVisible();
	await expect(page.getByText("25 unidades + 17 halls de andar + 1 hall de entrada + 1 outra área comum")).toBeVisible();
	await expect(page.getByRole("button", { name: "Alterar reserva" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Criar estrutura" })).toBeDisabled();
	await capture("w10b-over");

	await backTo(4);
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("button", { name: "Tirar a faixa 2" }).click();
	await expect(page.getByText("Total: 18 unidades em 10 andares")).toBeVisible();
	await continueTo("Áreas comuns", "Tipologias", "Disciplinas", "Prévia");
	await expect(page.getByText("1 torre · 11 andares · 18 unidades")).toBeVisible();
	await expect(page.getByText(new RegExp(`^Esta estrutura usa\\s20 de ${reserve} reservadas\\. Depois de criar, sobram\\s${reserve - 20}\\.$`))).toBeVisible();
	await expect(page.getByText("18 unidades + 1 hall de entrada + 1 outra área comum")).toBeVisible();
	await expect(page.getByText("Torre única")).toBeVisible();
	await capture("w4-preview");
	await page.getByRole("button", { name: "Criar estrutura" }).click();

	await expect(page).toHaveURL(`/projects/${target}`);
	await expect(page.getByText("Estrutura criada: 1 torre e 18 unidades.")).toBeVisible();
	await expect(page.getByRole("link", { name: "Ver tipologias" })).toHaveAttribute("href", `/projects/${target}/configuration#tipologias`);
	await shot("w16-ver-tipologias");
	await expect(page.getByRole("heading", { level: 2, name: "Fachada" })).toBeVisible();
	await expect(page.getByRole("list", { name: "Fachada" }).getByRole("listitem")).toHaveCount(11);
	await shot("w10-created");
	expect(Number((await query("SELECT count(*)::int AS n FROM location WHERE project_id = $1 AND type = 'unit'", [target]))[0].n)).toBe(18);
	expect(Number((await query("SELECT count(*)::int AS n FROM location WHERE project_id = $1 AND type = 'floor' AND name = '18º andar'", [target]))[0].n)).toBe(1);
}

async function delivered({ page, expect, shot, projectId }) {
	await page.goto(`/projects/${await projectId("Condomínio Bela Vista")}/structure/new`);
	await expect(page.getByText("A obra foi entregue: a estrutura não pode mais ser alterada.")).toBeVisible();
	await expect(page.getByRole("heading", { level: 2, name: "A obra foi entregue" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Voltar para a obra" })).toBeVisible();
	await expect(page.getByRole("button", { name: "Criar estrutura" })).toHaveCount(0);
	await shot("w15-delivered");
}

export default async function structureWizard(context) {
	const kit = toolkit(context);
	const session = await (await kit.page.request.get("/api/auth/get-session")).json();
	if (session?.user.email === "igor@vertice.test") return reserveOverForAdminWithoutUnits(kit);
	for (const section of [ruleTowers, ruleConflicts, previewAreas, disciplinesStep, newDiscipline, adjustments, check, checkLinks, marking, disciplineRefusals, oneTower, delivered]) {
		kit.note(`section ${section.name}`);
		await section(kit);
	}
}
