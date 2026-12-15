import { randomBytes, randomUUID } from "node:crypto";
import type { Page, Request } from "@playwright/test";
import { expect, test } from "../tutorial-seen";

test.use({
	storageState: { cookies: [], origins: [] },
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

interface SentLocation {
	id: string;
	name: string;
}

interface SentDiscipline {
	id: string;
	name: string;
	appliesEverywhere: boolean;
}

interface SentStructure {
	disciplines: SentDiscipline[];
	locations: SentLocation[];
}

interface ReadDiscipline {
	id: string;
	name: string;
	type: string;
	appliesEverywhere: boolean;
}

interface ReadLocation {
	disciplines: { name: string; applies: boolean }[];
}

const applyingAfterCreation: Record<string, string[]> = {
	"Torre A": ["Hidráulica", "Elétrica"],
	Térreo: ["Hidráulica", "Elétrica"],
	"Hall de entrada": ["Hidráulica", "Elétrica", "Gesso"],
	"1º andar": ["Hidráulica", "Elétrica"],
	"101": ["Hidráulica", "Elétrica", "Gesso"],
	"102": ["Hidráulica", "Elétrica", "Gesso"],
	"2º andar": ["Hidráulica", "Elétrica"],
	"201": ["Elétrica", "Gesso"],
	"202": ["Elétrica", "Gesso"],
	"3º andar": ["Hidráulica", "Elétrica"],
	"301": ["Hidráulica", "Elétrica", "Gesso"],
	"302": ["Hidráulica", "Elétrica", "Gesso"],
};

async function signUp(page: Page) {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Bruno Teste");
	await page
		.getByLabel("E-mail")
		.fill(`wizard-disciplinas-${randomUUID()}@e2e.test`);
	await page.getByLabel("Senha", { exact: true }).fill("tres-lajes-e-um-prumo");
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");
}

async function createProject(page: Page): Promise<string> {
	const projectId = randomUUID();
	const created = await page.request.post("/api/projects", {
		data: { id: projectId, name: "Casa Moinhos", units: 20 },
	});
	expect(created.ok()).toBe(true);
	return projectId;
}

async function continueTo(page: Page, step: string) {
	const button = page.getByRole("button", { name: `Continuar · ${step}` });
	if (await button.isVisible()) await button.click();
}

async function createDiscipline(
	page: Page,
	name: string,
	where: "Em todas as unidades e áreas comuns" | "Só onde for ligada",
) {
	await page.getByRole("button", { name: "Nova disciplina" }).click();
	const dialog = page.getByRole("dialog", { name: "Nova disciplina" });
	await dialog.getByRole("textbox", { name: "Nome" }).fill(name);
	await dialog.getByRole("radio", { name: where }).click();
	await dialog.getByRole("button", { name: "Criar" }).click();
	await expect(dialog).toBeHidden();
	await expect(
		page.getByRole("button", { name: `Tirar a disciplina ${name}` }),
	).toBeVisible();
}

async function adjustTurningOff(
	page: Page,
	where: { floor: string } | "tower",
	taps: string[],
	places: number,
) {
	await page.getByRole("button", { name: "Ajustar disciplinas" }).click();
	const batch = page.getByRole("dialog", { name: "Disciplinas em lote" });
	if (where === "tower") {
		await batch.getByRole("radio", { name: "Uma torre" }).click();
	} else {
		await batch
			.getByLabel("Andar", { exact: true })
			.selectOption({ label: where.floor });
	}
	const box = (name: string) =>
		batch.getByRole("checkbox", { name, exact: true });
	for (const name of taps) await box(name).click();
	for (const name of new Set(taps)) {
		await expect(box(name)).toHaveAttribute("aria-checked", "false");
	}
	await batch
		.getByRole("button", { name: `Aplicar a ${places} locais` })
		.click();
	await expect(batch).toBeHidden();
}

const isStructureCreation = (request: Request) =>
	request.method() === "POST" &&
	new URL(request.url()).pathname.endsWith("/structure");

test("the disciplines adjusted in the wizard are the ones the server reads back at every location", async ({
	page,
}) => {
	await signUp(page);
	const projectId = await createProject(page);

	await page.goto(`/projects/${projectId}/structure/new`);
	await page.getByLabel("Primeiro andar", { exact: true }).fill("1");
	await page.getByLabel("Último andar", { exact: true }).fill("3");
	await page.getByLabel("Finais", { exact: true }).fill("01, 02");
	await continueTo(page, "Áreas comuns");
	await continueTo(page, "Tipologias");
	await continueTo(page, "Disciplinas");

	await createDiscipline(
		page,
		"Pintura",
		"Em todas as unidades e áreas comuns",
	);
	await createDiscipline(page, "Piscina", "Só onde for ligada");
	await adjustTurningOff(
		page,
		{ floor: "2º andar" },
		["Hidráulica", "Pintura"],
		2,
	);
	await createDiscipline(page, "Gesso", "Em todas as unidades e áreas comuns");
	await adjustTurningOff(page, "tower", ["Pintura", "Pintura"], 7);

	await continueTo(page, "Prévia");
	const sending = page.waitForRequest(isStructureCreation);
	await page.getByRole("button", { name: "Criar estrutura" }).click();
	const sent = (await sending).postDataJSON() as SentStructure;
	await expect(
		page.getByText("Estrutura criada: 1 torre e 6 unidades."),
	).toBeVisible();

	const catalog = await page.request.get(
		`/api/projects/${projectId}/disciplines`,
	);
	expect(catalog.ok()).toBe(true);
	const { items } = (await catalog.json()) as { items: ReadDiscipline[] };
	expect(
		items
			.filter(({ type }) => type === "extra")
			.map(({ id, name, appliesEverywhere }) => ({
				id,
				name,
				appliesEverywhere,
			})),
	).toEqual(
		sent.disciplines.map(({ id, name, appliesEverywhere }) => ({
			id,
			name,
			appliesEverywhere,
		})),
	);
	expect(sent.disciplines.map(({ name }) => name)).toEqual([
		"Pintura",
		"Piscina",
		"Gesso",
	]);

	const applying: Record<string, string[]> = {};
	for (const { id, name } of sent.locations) {
		const read = await page.request.get(
			`/api/projects/${projectId}/locations/${id}`,
		);
		expect(read.ok()).toBe(true);
		const { disciplines } = (await read.json()) as ReadLocation;
		applying[name] = disciplines
			.filter(({ applies }) => applies)
			.map(({ name }) => name);
	}
	expect(applying).toEqual(applyingAfterCreation);
});
