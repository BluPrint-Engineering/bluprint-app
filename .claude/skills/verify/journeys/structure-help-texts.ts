export default async function structureHelpTexts({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const projectId = async (name) =>
		(await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = 'Construtora Horizonte'", [name]))[0].id;
	const towerId = async (project, name) =>
		(await query("SELECT l.id FROM location l WHERE l.project_id = $1 AND l.type = 'tower' AND l.name = $2", [project, name]))[0].id;
	const field = (name, at = 0) => page.getByRole("textbox", { name, exact: true }).nth(at);
	const fillRange = async (at, last) => {
		await field("Primeiro andar", at).fill("1");
		await field("Último andar", at).fill(last);
		await field("Finais", at).fill("01, 02");
	};
	const next = async (step) => {
		if (phone) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	};
	const back = async () => {
		if (phone) await page.getByRole("button", { name: "Voltar" }).click();
	};
	const viewLine = (text) => expect(page.getByText(text, { exact: true })).toBeVisible();
	const noLine = (text) => expect(page.getByText(text, { exact: true })).toHaveCount(0);
	const checkHelp = async (section, text) => {
		const button = page.getByRole("button", { name: `Ajuda: ${section}`, exact: true });
		await expect(button).toBeVisible();
		await expect(button).toHaveAttribute("aria-expanded", "false");
		await expect(page.getByText(text, { exact: true })).toBeHidden();
		await button.click();
		await expect(button).toHaveAttribute("aria-expanded", "true");
		await expect(page.getByText(text, { exact: true })).toBeVisible();
		await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))));
		await shot(`help-${section.replace(/\W+/g, "-").toLowerCase()}-open`);
		await button.click();
		await expect(button).toHaveAttribute("aria-expanded", "false");
		await expect(page.getByText(text, { exact: true })).toBeHidden();
	};

	const TORRES_HELP = "Uma torre nova começa igual à anterior, sem o Hall em cada andar. Com uma torre só, ela não aparece na navegação: a obra abre direto na fachada. Depois de criar, qualquer nome se troca na própria unidade.";
	const AREAS_HELP = "O hall de entrada e o Hall em cada andar estão no passo 1.";
	const NOVOS_HELP_TORRE_B = "Use andares que ela ainda não tem. Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.";
	const NOVOS_HELP_OBRA = "Use andares que ela ainda não tem. Os andares novos entram na obra pela ordem do número, com as suas faixas e finais.";
	const OLD_STEP1 = "Cada torre com as suas faixas de andares e os finais de cada faixa. Uma torre nova começa igual à anterior, sem o Hall em cada andar.";
	const OLD_STEP2 = "O hall de entrada e o Hall em cada andar estão no passo 1. Aqui entram as outras. Cada área comum criada usa 1 da reserva, como uma unidade.";
	const OLD_NOVOS = "Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.";

	const pátio = await projectId("Edifício Pátio Central");
	await page.goto(`/projects/${pátio}/structure/new`);
	await expect(page.getByRole("heading", { level: 1, name: "Montar estrutura" })).toBeVisible();
	await noLine(OLD_STEP1);
	await viewLine("Andar fora de uma faixa não existe.");
	await viewLine("Cada um usa 1 da reserva.");
	await viewLine("Vale para a obra toda.");
	await noLine("Com uma torre só, ela não aparece na navegação: a obra abre direto na fachada.");
	await checkHelp("Torres e andares", TORRES_HELP);
	await shot("t4-montar-uma-torre");

	await fillRange(0, "10");
	await next("Áreas comuns");
	await expect(page.getByRole("heading", { level: 2, name: "Áreas comuns" })).toBeVisible();
	await viewLine("Cada área comum usa 1 da reserva.");
	await noLine(OLD_STEP2);
	await checkHelp("Áreas comuns", AREAS_HELP);
	await shot("t4-montar-uma-torre-areas");

	await back();
	await expect(page.getByRole("heading", { level: 2, name: "Torres e andares" })).toBeVisible();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await fillRange(1, "5");
	await checkHelp("Torres e andares", TORRES_HELP);
	await shot("t4-montar-duas-torres");

	await next("Áreas comuns");
	await expect(page.getByRole("heading", { level: 2, name: "Áreas comuns" })).toBeVisible();
	await viewLine("Cada área comum usa 1 da reserva.");
	await checkHelp("Áreas comuns", AREAS_HELP);
	await shot("t4-montar-duas-torres-areas");

	const jardins = await projectId("Residencial Jardins");
	const towerB = await towerId(jardins, "Torre B");
	await page.goto(`/projects/${jardins}/structure/new?tower=${towerB}`);
	await expect(page.getByRole("heading", { level: 1, name: "Adicionar andares à Torre B" })).toBeVisible();
	await viewLine("A Torre B tem hoje do 1º ao 10º andar.");
	await noLine(OLD_NOVOS);
	await checkHelp("Novos andares", NOVOS_HELP_TORRE_B);
	await shot("t4-novos-andares-varias-torres");

	const aurora = await projectId("Edifício Aurora");
	const torreA = await towerId(aurora, "Torre A");
	await page.goto(`/projects/${aurora}/structure/new?tower=${torreA}`);
	await expect(page.getByRole("heading", { level: 1, name: "Adicionar andares" })).toBeVisible();
	await expect(page.getByText(/^A obra tem hoje do 1º ao 8º andar\.$/)).toBeVisible();
	await checkHelp("Novos andares", NOVOS_HELP_OBRA);
	await shot("t4-novos-andares-uma-torre");
}
