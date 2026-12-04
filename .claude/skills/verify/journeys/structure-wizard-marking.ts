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

export default async function structureWizardMarking({ page, shot, expect, query, device }) {
	const phone = device === "phone";
	const name = phone ? "Residencial Ipê Amarelo" : "Edifício Maré Alta";
	const [project] = await query("SELECT p.id FROM project p JOIN organization o ON o.id = p.organization_id WHERE p.name = $1 AND o.name = $2", [name, "Construtora Horizonte"]);
	await page.goto(`/projects/${project.id}/structure/new`);
	await page.getByRole("textbox", { name: "Primeiro andar", exact: true }).fill("2");
	await page.getByRole("textbox", { name: "Último andar", exact: true }).fill("3");
	await page.getByRole("textbox", { name: "Finais", exact: true }).fill("01, 02");
	await page.getByRole("checkbox", { name: "Hall em cada andar" }).click();
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	if (phone) await page.getByRole("button", { name: "Continuar · Áreas comuns" }).click();
	await page.getByLabel("Área comum da obra").fill("Garagem");
	await page.getByLabel("Área comum da obra").press("Enter");
	await page.getByLabel("Área comum de cada torre").fill("Salão de festas");
	await page.getByLabel("Área comum de cada torre").press("Enter");
	if (phone) {
		await page.getByRole("button", { name: "Continuar · Tipologias" }).click();
		await page.getByRole("button", { name: "Continuar · Disciplinas" }).click();
	}
	await page.getByRole("button", { name: "Nova disciplina" }).click();
	const newDiscipline = page.getByRole("dialog", { name: "Nova disciplina" });
	await newDiscipline.getByRole("textbox", { name: "Nome" }).fill("Piscina");
	await newDiscipline.getByRole("radio", { name: /Só onde for ligada/ }).click();
	await newDiscipline.getByRole("button", { name: "Criar" }).click();
	await expect(newDiscipline).toBeHidden();
	if (phone) await page.getByRole("button", { name: "Continuar · Prévia" }).click();

	const preview = phone ? page.getByRole("main") : page.getByRole("complementary", { name: "Prévia" });
	const settle = () => page.evaluate(() => Promise.allSettled(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished)));
	const capture = async (shotName) => {
		await settle();
		await shot(shotName);
		if (phone) {
			await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
			await expect(preview.getByRole("button", { name: /^(Marcar locais|Cancelar)$/ })).toBeInViewport();
			await expect.poll(() => unpaintedFacadeRowsOnScreen(preview), { message: `façade rows on screen are painted before ${shotName}-end` }).toBe(0);
			await shot(`${shotName}-end`, { screenOnly: true });
		}
	};
	const garage = preview.getByRole("list", { name: "Áreas comuns da obra" }).getByRole("button", { name: /^Garagem,/ });
	const party = preview.getByRole("list", { name: "Fachada da Torre A" }).getByRole("button", { name: /^Salão de festas,/ });
	const unit = preview.getByRole("list", { name: "Fachada da Torre A" }).getByRole("button", { name: /^201,/ });
	const check = phone ? page.getByRole("dialog", { name: "201" }) : page.getByRole("complementary", { name: "Conferência" });
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await capture("w7b-idle");
	await unit.click();
	await expect(check.getByText("Unidade · só leitura, nada aqui é salvo")).toBeVisible();
	await check.getByRole("button", { name: "Fechar a conferência" }).click();
	await expect(check).toBeHidden();

	await preview.getByRole("button", { name: "Marcar locais" }).click();
	await expect(preview.getByText("Toque para marcar.")).toBeVisible();
	await expect(preview.getByRole("button", { name: "Disciplinas", exact: true })).toHaveCount(0);
	await unit.click();
	await expect(preview.getByText("1 marcado")).toBeVisible();
	await garage.click();
	await party.click();
	await expect(preview.getByText("3 marcados")).toBeVisible();
	await expect(check).toBeHidden();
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
	await capture("w7b-marked");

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
	await capture("w7b-applied");

	if (phone) await page.getByRole("button", { name: "Voltar" }).click();
	await expect(page.getByText("Garagem e Salão de festas · 2 locais")).toBeVisible();
	await expect(page.getByText("Liga Piscina.", { exact: true })).toBeVisible();
	if (phone) {
		await shot("w7b-adjustment-row");
		await page.getByRole("button", { name: "Continuar · Prévia" }).click();
		await expect(preview.getByText("Toque para marcar.")).toBeVisible();
	}

	await unit.click();
	await expect(preview.getByText("1 marcado")).toBeVisible();
	if (phone) {
		await page.getByRole("button", { name: "Voltar" }).click();
		await page.getByRole("button", { name: "Continuar · Prévia" }).click();
		await expect(preview.getByText("1 marcado")).toBeVisible();
		await expect(unit).toHaveAccessibleName(/^201, .*, marcado$/);
	}
	await page.reload();
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();
	await expect(preview.getByRole("button", { name: /, marcado$/ })).toHaveCount(0);
	if (phone) await page.getByRole("button", { name: "Voltar" }).click();
	await expect(page.getByText("Garagem e Salão de festas · 2 locais")).toBeVisible();
	if (phone) await page.getByRole("button", { name: "Continuar · Prévia" }).click();

	await page.getByRole("button", { name: "Criar estrutura" }).click();
	await expect(page).toHaveURL(new RegExp(`/projects/${project.id}$`));
	const receivers = await query(
		"SELECT l.name AS location, parent.name AS parent, ld.applies FROM location_discipline ld JOIN location l ON l.id = ld.location_id LEFT JOIN location parent ON parent.id = l.parent_id JOIN discipline d ON d.id = ld.discipline_id WHERE ld.project_id = $1 AND d.name = 'Piscina' ORDER BY l.name",
		[project.id],
	);
	expect(receivers).toEqual([
		{ location: "Garagem", parent: null, applies: true },
		{ location: "Salão de festas", parent: "Torre A", applies: true },
	]);
}
