import { randomBytes, randomUUID } from "node:crypto";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../tutorial-seen";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

interface ReadTypology {
	name: string;
}

interface ReadArea {
	id: string;
	name: string;
	typology: ReadTypology | null;
}

interface ReadFloor {
	name: string;
	units: ReadArea[];
	commonAreas: ReadArea[];
}

interface ReadTower {
	name: string;
	floors: ReadFloor[];
	commonAreas: ReadArea[];
}

interface ReadStructure {
	towers: ReadTower[];
	commonAreas: ReadArea[];
	counts: {
		towers: number;
		floors: number;
		units: number;
		commonAreas: number;
	};
}

interface ReadLocation {
	typology: ReadTypology | null;
	rooms: { name: string }[];
	disciplines: { name: string; applies: boolean }[];
}

interface UnitsBalance {
	reserved: number;
	used: number;
	remaining: number;
}

const createdTowerA = {
	tower: "Torre A",
	floors: [
		{ floor: "Térreo", units: [], areas: ["Hall de entrada"] },
		{ floor: "1º andar", units: ["101", "102"], areas: ["Hall"] },
		{ floor: "2º andar", units: ["201", "202"], areas: ["Hall"] },
		{ floor: "3º andar", units: ["301", "302"], areas: ["Hall"] },
		{ floor: "4º andar", units: ["401"], areas: ["Hall"] },
		{ floor: "5º andar", units: ["501"], areas: ["Hall"] },
	],
};

const createdTowers = [
	createdTowerA,
	{
		tower: "Torre B",
		floors: [
			{ floor: "Térreo", units: [], areas: ["Hall de entrada"] },
			{
				floor: "1º andar",
				units: ["101", "102", "103", "104"],
				areas: [],
			},
			{
				floor: "2º andar",
				units: ["201", "202", "203", "204"],
				areas: [],
			},
		],
	},
];

async function signUp(page: Page) {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Bruno Teste");
	await page.getByLabel("E-mail").fill(`wizard-${randomUUID()}@e2e.test`);
	await page.getByLabel("Senha", { exact: true }).fill("tres-lajes-e-um-prumo");
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");
}

async function createProject(
	page: Page,
	name: string,
	units: string,
): Promise<string> {
	await page.goto("/projects/new");
	await page.getByLabel("Nome da obra").fill(name);
	await page.getByLabel("Unidades reservadas").fill(units);
	await page.getByRole("button", { name: "Criar obra" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/configuration$/);
	const [, projectId] = /\/projects\/([0-9a-f-]{36})\//.exec(page.url()) ?? [];
	await page.getByRole("link", { name: "Início da obra" }).click();
	await expect(
		page.getByRole("heading", { name: "A obra ainda não tem estrutura" }),
	).toBeVisible();
	return projectId ?? "";
}

async function describeRange(
	page: Page,
	at: number,
	range: { first?: string; last: string; finals: string },
) {
	if (range.first !== undefined) {
		await page
			.getByLabel("Primeiro andar", { exact: true })
			.nth(at)
			.fill(range.first);
	}
	await page
		.getByLabel("Último andar", { exact: true })
		.nth(at)
		.fill(range.last);
	await page.getByLabel("Finais", { exact: true }).nth(at).fill(range.finals);
}

async function continueTo(page: Page, step: string) {
	const button = page.getByRole("button", { name: `Continuar · ${step}` });
	if (await button.isVisible()) await button.click();
}

async function readApi<T>(page: Page, path: string): Promise<T> {
	const answer = await page.request.get(path);
	expect(answer.ok()).toBe(true);
	return (await answer.json()) as T;
}

async function addRoom(page: Page, at: number, room: string) {
	await page.getByLabel("Novo cômodo").nth(at).fill(room);
	await page.getByLabel("Novo cômodo").nth(at).press("Enter");
	await expect(
		page.getByRole("button", { name: `Tirar ${room}` }),
	).toBeVisible();
}

async function expectCheck(
	check: Locator,
	shown: {
		path: string;
		typology: string;
		rooms: string[];
		disciplines: string;
	},
) {
	await expect(check.getByText(shown.path, { exact: true })).toBeVisible();
	await expect(check.getByText(shown.typology, { exact: true })).toBeVisible();
	await expect(check.getByRole("listitem")).toHaveText(shown.rooms);
	await expect(
		check.getByText(shown.disciplines, { exact: true }),
	).toBeVisible();
	await check.getByRole("button", { name: "Fechar a conferência" }).click();
	await expect(check).toBeHidden();
}

const shapeOf = (structure: ReadStructure) =>
	structure.towers.map(({ name, floors }) => ({
		tower: name,
		floors: floors.map((floor) => ({
			floor: floor.name,
			units: floor.units.map((unit) => unit.name),
			areas: floor.commonAreas.map((area) => area.name),
		})),
	}));

function typologiesOf(locations: ReadArea[]) {
	const counts: Record<string, number> = {};
	for (const { typology } of locations) {
		const name = typology?.name ?? "sem tipologia";
		counts[name] = (counts[name] ?? 0) + 1;
	}
	return counts;
}

const readBack = ({ typology, rooms, disciplines }: ReadLocation) => ({
	typology: typology?.name ?? null,
	rooms: rooms.map(({ name }) => name),
	applying: disciplines
		.filter(({ applies }) => applies)
		.map(({ name }) => name),
});

test("a draft survives reload and a second tab cannot overwrite newer changes", async ({
	page,
	context,
}) => {
	await signUp(page);
	await createProject(page, "Obra rascunho", "75");
	await page.getByRole("link", { name: "Montar estrutura" }).click();
	await describeRange(page, 0, { first: "1", last: "4", finals: "01, 02" });
	await page.reload();
	await expect(page.getByText("Rascunho restaurado")).toBeVisible();
	await expect(page.getByLabel("Último andar", { exact: true })).toHaveValue(
		"4",
	);
	const other = await context.newPage();
	await other.goto(page.url());
	await expect(other.getByText("Rascunho restaurado")).toBeVisible();
	await other.getByLabel("Último andar", { exact: true }).fill("6");
	await expect(
		page.getByText("Este rascunho mudou em outra aba"),
	).toBeVisible();
	await expect(page.getByLabel("Último andar", { exact: true })).toBeDisabled();
	await page
		.getByRole("button", { name: "Carregar a versão mais recente" })
		.click();
	await expect(page.getByLabel("Último andar", { exact: true })).toHaveValue(
		"6",
	);
	await other.close();
});

test("a new account builds the team's two towers with the wizard and the server creates what the preview and the check showed", async ({
	page,
	isMobile,
}) => {
	await signUp(page);
	const projectId = await createProject(page, "Casa Moinhos", "75");
	const api = `/api/projects/${projectId}`;
	const before = await readApi<UnitsBalance>(page, `${api}/units`);

	await page.getByRole("link", { name: "Montar estrutura" }).click();
	await expect(page).toHaveURL(`/projects/${projectId}/structure/new`);
	await expect(
		page.getByRole("heading", { level: 1, name: "Montar estrutura" }),
	).toBeVisible();

	await describeRange(page, 0, { first: "1", last: "3", finals: "01, 02" });
	await page.getByRole("button", { name: "Uma torre a mais" }).click();
	await describeRange(page, 1, { last: "2", finals: "01, 04" });
	await page
		.getByRole("button", { name: "Faixa", exact: true })
		.first()
		.click();
	await expect(
		page.getByLabel("Primeiro andar", { exact: true }).nth(1),
	).toHaveValue("4");
	await describeRange(page, 1, { last: "5", finals: "01" });
	await expect(
		page.getByText("Torre A: 8 unidades em 5 andares", { exact: true }),
	).toBeVisible();
	await expect(
		page.getByText("Torre B: 8 unidades em 2 andares", { exact: true }),
	).toBeVisible();
	await page
		.getByRole("checkbox", { name: "Hall em cada andar" })
		.first()
		.click();
	await page
		.getByRole("combobox", { name: "Tipologia dos halls (opcional)" })
		.selectOption({ label: "Nova tipologia de área comum…" });
	const naming = page.getByRole("dialog");
	await naming.getByRole("textbox", { name: "Nome" }).fill("Hall padrão");
	await naming.getByRole("button", { name: "Criar" }).click();
	await expect(naming).toBeHidden();

	await continueTo(page, "Áreas comuns");
	await page.getByLabel("Área comum da obra").fill("Garagem");
	await page.getByLabel("Área comum da obra").press("Enter");
	await expect(
		page.getByRole("button", { name: "Tirar Garagem" }),
	).toBeVisible();

	await continueTo(page, "Tipologias");
	for (const room of ["Sala", "Cozinha", "Quarto"])
		await addRoom(page, 0, room);
	await addRoom(page, 1, "Circulação");
	const rule = page.getByRole("group", { name: "Regra 1" });
	const ruleTowers = rule.getByRole("button", { name: "Torres da regra 1" });
	await ruleTowers.click();
	const towersMenu = page.getByRole("menu", { name: "Torres da regra 1" });
	await towersMenu
		.getByRole("menuitemcheckbox", { name: "Torre B", exact: true })
		.click();
	await page.keyboard.press("Escape");
	await expect(towersMenu).toHaveCount(0);
	await expect(ruleTowers).toContainText("Todas as torres");
	await expect(rule.getByText("16 unidades", { exact: true })).toBeVisible();

	await continueTo(page, "Disciplinas");
	await page.getByRole("button", { name: "Nova disciplina" }).click();
	const newDiscipline = page.getByRole("dialog", { name: "Nova disciplina" });
	await newDiscipline.getByRole("textbox", { name: "Nome" }).fill("Piscina");
	await newDiscipline
		.getByRole("radio", { name: "Só onde for ligada" })
		.click();
	await newDiscipline.getByRole("button", { name: "Criar" }).click();
	await expect(newDiscipline).toBeHidden();
	await expect(
		page.getByRole("button", { name: "Tirar a disciplina Piscina" }),
	).toBeVisible();

	await continueTo(page, "Prévia");
	const preview = isMobile
		? page.getByRole("main")
		: page.getByRole("complementary", { name: "Prévia" });
	await expect(
		preview.getByText("2 torres · 9 andares · 16 unidades", { exact: true }),
	).toBeVisible();
	await expect(
		preview.getByText("8 áreas comuns · Tipologia A: 16", { exact: true }),
	).toBeVisible();
	await expect(
		preview.getByText(
			/^Esta estrutura usa\s24 de 75 reservadas\. Depois de criar, sobram\s51\.$/,
		),
	).toBeVisible();
	await expect(
		preview.getByText(
			"16 unidades + 5 halls de andar + 2 halls de entrada + 1 outra área comum",
			{ exact: true },
		),
	).toBeVisible();

	const towerA = preview.getByRole("list", { name: "Fachada da Torre A" });
	const garage = preview
		.getByRole("list", { name: "Áreas comuns da obra" })
		.getByRole("button", { name: /^Garagem,/ });
	const entrance = towerA.getByRole("button", { name: /^Hall de entrada,/ });
	await preview.getByRole("button", { name: "Marcar locais" }).click();
	await garage.click();
	await entrance.click();
	await expect(preview.getByText("2 marcados", { exact: true })).toBeVisible();
	await preview
		.getByRole("button", { name: "Disciplinas", exact: true })
		.click();
	const batch = page.getByRole("dialog", { name: "Disciplinas em lote" });
	await expect(
		batch.getByRole("radio", { name: "Marcados (2)" }),
	).toBeChecked();
	await batch.getByRole("checkbox", { name: "Piscina" }).click();
	await batch.getByRole("button", { name: "Aplicar a 2 locais" }).click();
	await expect(batch).toBeHidden();
	await preview.getByRole("button", { name: "Cancelar" }).click();
	await expect(preview.getByText("Toque para conferir.")).toBeVisible();

	const checkOf = (name: string) =>
		page
			.getByRole("dialog", { name })
			.or(page.getByRole("complementary", { name: "Conferência" }));
	await towerA.getByRole("button", { name: "201, Tipologia A" }).click();
	await expectCheck(checkOf("201"), {
		path: "Torre A › 2º andar › 201",
		typology: "Tipologia A",
		rooms: ["Sala", "Cozinha", "Quarto"],
		disciplines: "Hidráulica e Elétrica. Geral vale sempre.",
	});
	await towerA
		.getByRole("button", { name: "Hall, Hall padrão" })
		.nth(3)
		.click();
	await expectCheck(checkOf("Hall"), {
		path: "Torre A › 2º andar › Hall",
		typology: "Hall padrão",
		rooms: ["Circulação"],
		disciplines: "Hidráulica e Elétrica. Geral vale sempre.",
	});

	await page.getByRole("button", { name: "Criar estrutura" }).click();
	await expect(page).toHaveURL(`/projects/${projectId}`);
	const created = page
		.getByRole("listitem")
		.filter({ hasText: "Estrutura criada: 2 torres e 16 unidades." });
	await expect(created).toBeVisible();
	await created.getByRole("button", { name: "Fechar aviso" }).click();
	await expect(created).toBeHidden();

	const structure = await readApi<ReadStructure>(page, `${api}/structure`);
	expect(structure.counts).toEqual({
		towers: 2,
		floors: 9,
		units: 16,
		commonAreas: 8,
	});
	expect(shapeOf(structure)).toEqual(createdTowers);
	expect(structure.towers.map((tower) => tower.commonAreas)).toEqual([[], []]);
	expect(structure.commonAreas.map(({ name }) => name)).toEqual(["Garagem"]);
	const floors = structure.towers.flatMap((tower) => tower.floors);
	expect(typologiesOf(floors.flatMap((floor) => floor.units))).toEqual({
		"Tipologia A": 16,
	});
	expect(typologiesOf(floors.flatMap((floor) => floor.commonAreas))).toEqual({
		"Hall padrão": 5,
		"sem tipologia": 2,
	});

	const after = await readApi<UnitsBalance>(page, `${api}/units`);
	expect(before.remaining - after.remaining).toBe(24);
	expect(after).toEqual({ reserved: 75, used: 24, remaining: 51 });

	const [towerARead] = structure.towers;
	const floorOf = (name: string) =>
		towerARead?.floors.find((floor) => floor.name === name);
	const read = async (location: ReadArea | undefined) =>
		readBack(
			await readApi<ReadLocation>(page, `${api}/locations/${location?.id}`),
		);
	expect(await read(floorOf("2º andar")?.units[0])).toEqual({
		typology: "Tipologia A",
		rooms: ["Sala", "Cozinha", "Quarto"],
		applying: ["Hidráulica", "Elétrica"],
	});
	expect(await read(floorOf("2º andar")?.commonAreas[0])).toEqual({
		typology: "Hall padrão",
		rooms: ["Circulação"],
		applying: ["Hidráulica", "Elétrica"],
	});
	for (const marked of [
		structure.commonAreas[0],
		floorOf("Térreo")?.commonAreas[0],
	]) {
		expect((await read(marked)).applying).toEqual([
			"Hidráulica",
			"Elétrica",
			"Piscina",
		]);
	}

	await expect(
		page.getByRole("link", { name: "Garagem", exact: true }),
	).toBeVisible();
	await page.getByRole("link", { name: /^Torre A/ }).click();
	const facade = page.getByRole("list", { name: "Fachada da Torre A" });
	const rows = facade.getByRole("listitem");
	await expect(rows).toHaveCount(6);
	for (const [at, { floor, units, areas }] of [...createdTowerA.floors]
		.reverse()
		.entries()) {
		const links = [floor, ...units.map((unit) => `Unidade ${unit}`), ...areas];
		await expect(rows.nth(at).getByRole("link")).toHaveCount(links.length);
		for (const name of links)
			await expect(
				rows.nth(at).getByRole("link", { name, exact: true }),
			).toBeVisible();
	}
	await facade.getByRole("link", { name: "Unidade 501" }).click();
	await expect(
		page.getByRole("heading", { level: 1, name: "501" }),
	).toBeVisible();
	await expect(page.getByText("Tipologia A").first()).toBeVisible();
	await expect(page.getByText("Sala", { exact: true })).toBeVisible();

	await page.getByRole("button", { name: "Adicionar cômodo" }).click();
	await page.getByLabel("Adicionar cômodo").fill("Lavanderia");
	await page.getByLabel("Adicionar cômodo").press("Enter");
	const rooms = page.getByRole("list", { name: "Cômodos" });
	await expect(rooms.getByText("Lavanderia")).toBeVisible();
	await expect(rooms.getByText("Só desta unidade")).toBeVisible();
	await expect(page.getByText("1 alteração")).toBeVisible();

	await page
		.getByRole("link", { name: "Torre A", exact: true })
		.first()
		.click();
	await facade.getByRole("link", { name: "5º andar" }).click();
	await expect(
		page.getByRole("heading", { level: 1, name: "5º andar" }),
	).toBeVisible();
	await page.getByRole("button", { name: "Ações da unidade 501" }).click();
	await page.getByRole("menuitem", { name: "Remover unidade" }).click();
	await expect(page.getByText("Unidade 501 excluída.")).toBeVisible();
	await expect(
		page.getByRole("button", { name: "Ações da unidade 501" }),
	).toHaveCount(0);

	await page.getByRole("button", { name: "Desfazer" }).click();
	await expect(
		page.getByRole("button", { name: "Ações da unidade 501" }),
	).toBeVisible();
	await page.getByRole("link", { name: /^501/ }).click();
	await expect(
		page.getByRole("list", { name: "Cômodos" }).getByText("Lavanderia"),
	).toBeVisible();
	await expect(page.getByText("1 alteração")).toBeVisible();
});
