export default async function structureHelpTexts({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const projectId = async (name) =>
		(await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = 'Construtora Horizonte'", [name]))[0].id;
	const towerId = async (project, name) =>
		(await query("SELECT l.id FROM location l WHERE l.project_id = $1 AND l.type = 'tower' AND l.name = $2", [project, name]))[0].id;
	const scrollEnd = () => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
	const field = (name) => page.getByRole("textbox", { name, exact: true }).first();
	const continueTo = async (step) => {
		if (phone) await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	};
	// Abre a ajuda, confere o texto, fecha e confere que sumiu.
	const checkHelp = async (section, text) => {
		const button = page.getByRole("button", { name: `Ajuda: ${section}`, exact: true });
		await expect(button).toBeVisible();
		await expect(button).toHaveAttribute("aria-expanded", "false");
		await expect(page.getByText(text, { exact: true })).toBeHidden();
		await button.click();
		await expect(button).toHaveAttribute("aria-expanded", "true");
		await expect(page.getByText(text, { exact: true })).toBeVisible();
		await shot(`help-${section.replace(/\W+/g, "-").toLowerCase()}-open`);
		await button.click();
		await expect(button).toHaveAttribute("aria-expanded", "false");
		await expect(page.getByText(text, { exact: true })).toBeHidden();
	};
	const viewLine = (text) => expect(page.getByText(text, { exact: true })).toBeVisible();
	const noLine = (text) => expect(page.getByText(text, { exact: true })).toHaveCount(0);

	const TORRES_HELP = "Uma torre nova começa igual à anterior, sem o Hall em cada andar. Com uma torre só, ela não aparece na navegação: a obra abre direto na fachada. Depois de criar, qualquer nome se troca na própria unidade.";
	const NOVOS_HELP = "Use andares que ela ainda não tem. Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.";
	const AREAS_HELP = "O hall de entrada e o Hall em cada andar estão no passo 1.";

	// Montar, uma torre: a configuração da obra nova.
	const pátio = await projectId("Edifício Pátio Central");
	await page.goto(`/projects/${pátio}/structure/new`);
	await expect(page.getByRole("heading", { level: 1, name: "Montar estrutura" })).toBeVisible();
	await noLine("Cada torre com as suas faixas de andares e os finais de cada faixa. Uma torre nova começa igual à anterior, sem o Hall em cada andar.");
	viewLine("Andar fora de uma faixa não existe.");
	viewLine("Cada um usa 1 da reserva.");
	viewLine("Vale para a obra toda.");
	noLine("Com uma torre só, ela não aparece na navegação: a obra abre direto na fachada.");
	await checkHelp("Torres e andares", TORRES_HELP);
	await shot("t4-montar-uma-torre");

	// Montar, duas torres: a mesma ajuda, com o contador em duas torres.
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await expect(page.getByText("Quantas torres?")).toBeVisible();
	await checkHelp("Torres e andares", TORRES_HELP);
	await shot("t4-montar-duas-torres");

	// Passo 2 nas duas configurações: a linha à vista e a ajuda do passo.
	await field("Primeiro andar").first().fill("1");
	await field("Último andar").first().fill("10");
	await field("Finais").first().fill("01, 02");
	await continueTo("Áreas comuns");
	await expect(page.getByRole("heading", { level: 2, name: "Áreas comuns" })).toBeVisible();
	viewLine("Cada área comum usa 1 da reserva.");
	noLine("O hall de entrada e o Hall em cada andar estão no passo 1. Aqui entram as outras. Cada área comum criada usa 1 da reserva, como uma unidade.");
	await checkHelp("Áreas comuns", AREAS_HELP);
	if (phone) await scrollEnd();
	await shot("t4-montar-areas");

	// Adicionar andares com várias torres: Torre B.
	const jardins = await projectId("Residencial Jardins");
	const towerB = await towerId(jardins, "Torre B");
	await page.goto(`/projects/${jardins}/structure/new?tower=${towerB}`);
	await expect(page.getByRole("heading", { level: 1, name: "Adicionar andares à Torre B" })).toBeVisible();
	viewLine("A Torre B tem hoje do 1º ao 10º andar.");
	noLine("Os andares novos entram na Torre B pela ordem do número, com as suas faixas e finais.");
	await checkHelp("Novos andares", NOVOS_HELP);
	await shot("t4-novos-andares-varias-torres");

	// Adicionar andares com uma torre só: Casa Moinhos.
	const [single] = await query(
		"SELECT p.id AS project, t.id AS tower FROM project p JOIN organization o ON o.id = p.organization_id JOIN location t ON t.project_id = p.id AND t.type = 'tower' WHERE o.name = 'Construtora Horizonte' AND (SELECT count(*) FROM location x WHERE x.project_id = p.id AND x.type = 'tower') = 1 AND EXISTS (SELECT 1 FROM location f WHERE f.parent_id = t.id AND f.type = 'floor') ORDER BY p.name LIMIT 1",
		[],
	);
	await page.goto(`/projects/${single.project}/structure/new?tower=${single.tower}`);
	await expect(page.getByRole("heading", { level: 1, name: "Adicionar andares" })).toBeVisible();
	await expect(page.getByText(/^A obra tem hoje .+ andar\.$/)).toBeVisible();
	await checkHelp("Novos andares", NOVOS_HELP);
	await shot("t4-novos-andares-uma-torre");
}
