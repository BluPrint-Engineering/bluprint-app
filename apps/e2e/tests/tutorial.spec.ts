import { randomBytes, randomUUID } from "node:crypto";
import { expect, type Locator, type Page, test } from "@playwright/test";

const PASSWORD = "tres-lajes-e-um-prumo";

test.use({
	storageState: { cookies: [], origins: [] },
	reducedMotion: "reduce",
	extraHTTPHeaders: {
		"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
	},
});

async function signUpWithAnObra(page: Page, email: string) {
	await page.goto("/signup");
	await page.getByLabel("Nome completo").fill("Ana da Obra");
	await page.getByLabel("E-mail").fill(email);
	await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
	await page
		.getByRole("checkbox", {
			name: "Aceito os termos de uso e a política de privacidade",
		})
		.click();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await expect(page).toHaveURL("/projects");
	await page.goto("/projects/new");
	await page.getByLabel("Nome da obra").fill("Casa do Tutorial");
	await page.getByLabel("Unidades reservadas").fill("5");
	await page.getByRole("button", { name: "Criar obra" }).click();
	await expect(page).toHaveURL(/\/projects\/[0-9a-f-]{36}\/configuration$/);
	return page.url().replace(/\/configuration$/, "/structure/new");
}

const chapter = (page: Page, size: number) =>
	page.getByRole("dialog", { name: new RegExp(`^Tutorial · 1 de ${size}$`) });

const DESKTOP_ALL = 9;

test("first time shows chapter 1, Pular ends it, and neither a reload nor another browser of the same person shows it again", async ({
	page,
	browser,
	isMobile,
}) => {
	const size = isMobile ? 3 : 4;
	const email = `tutorial-${randomUUID()}@e2e.test`;
	const wizard = await signUpWithAnObra(page, email);

	await page.goto(wizard);
	await expect(chapter(page, size)).toBeVisible();
	await expect(page.getByRole("button", { name: "Próximo" })).toBeFocused();
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeFocused();

	await page.reload();
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeVisible();
	await expect(page.getByRole("dialog")).toHaveCount(0);

	const other = await browser.newContext({
		viewport: page.viewportSize(),
		extraHTTPHeaders: {
			"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
		},
	});
	try {
		const second = await other.newPage();
		await second.goto("/login");
		await second.getByLabel("E-mail").fill(email);
		await second.getByLabel("Senha", { exact: true }).fill(PASSWORD);
		await second.getByRole("button", { name: "Entrar" }).click();
		await expect(second).toHaveURL("/projects");
		await second.goto(wizard);
		await expect(
			second.getByRole("button", { name: "Tutorial", exact: true }),
		).toBeVisible();
		await expect(second.getByRole("dialog")).toHaveCount(0);

		await second.getByRole("button", { name: "Tutorial", exact: true }).click();
		await expect(chapter(second, isMobile ? size : DESKTOP_ALL)).toBeVisible();
	} finally {
		await other.close();
	}
});

test("Entendi on the last stop saves only chapter 1 and returns focus to Tutorial", async ({
	page,
	isMobile,
}) => {
	const size = isMobile ? 3 : 4;
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);

	await page.goto(wizard);
	for (let stop = 1; stop < size; stop++) {
		await expect(
			page.getByRole("dialog", {
				name: new RegExp(`^Tutorial · ${stop} de ${size}$`),
			}),
		).toBeVisible();
		await expect(page.getByRole("button", { name: "Próximo" })).toBeFocused();
		await page.getByRole("button", { name: "Próximo" }).click();
	}
	await expect(page.getByRole("button", { name: "Entendi" })).toBeFocused();
	const saved = page.waitForRequest(
		(request) =>
			request.method() === "PUT" && request.url().endsWith("/api/me/tutorial"),
	);
	await page.getByRole("button", { name: "Entendi" }).click();
	expect((await saved).postDataJSON()).toEqual({
		chapters: ["structure.towers"],
	});
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeFocused();
});

test("a long obra name wraps beside the Tutorial button instead of running under it", async ({
	page,
}) => {
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	await page.goto(wizard);
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);

	await page
		.getByRole("link", { name: "Casa do Tutorial" })
		.evaluate((link) => {
			if (link.lastChild)
				link.lastChild.textContent = "Condomínio Residencial ".repeat(5).trim();
		});

	const back = await page
		.getByRole("link", { name: /^Condomínio Residencial/ })
		.boundingBox();
	const button = await page
		.getByRole("button", { name: "Tutorial", exact: true })
		.boundingBox();
	expect(back && button && back.x + back.width <= button.x).toBe(true);
});

test("a failed read of the seen chapters does not open the tutorial, and the button still does", async ({
	page,
	isMobile,
}) => {
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	let aborted = 0;
	await page.route("**/api/me/tutorial", (route) => {
		aborted += 1;
		return route.abort();
	});

	await page.goto(wizard);

	await expect.poll(() => aborted).toBeGreaterThanOrEqual(2);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toBeVisible();
	await page.waitForLoadState("networkidle");
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	await expect(chapter(page, isMobile ? 3 : DESKTOP_ALL)).toBeVisible();
});

test("a delivered obra never opens the tutorial", async ({ page }) => {
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	const projectId = wizard.match(/\/projects\/([0-9a-f-]{36})\//)?.[1];
	const delivered = await page.request.post(
		`/api/projects/${projectId}/delivery`,
	);
	expect(delivered.ok()).toBe(true);

	await page.goto(wizard);

	await expect(
		page.getByText("A obra foi entregue", { exact: true }),
	).toBeVisible();
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toHaveCount(0);
});

async function openAreas(page: Page, isMobile: boolean) {
	if (isMobile) {
		await page.getByLabel("Primeiro andar").fill("1");
		await page.getByLabel("Último andar").fill("4");
		await page.getByLabel("Finais").fill("01, 02");
		await page
			.getByRole("button", { name: "Continuar · Áreas comuns" })
			.click();
		return;
	}
	await page
		.locator('[data-tour-section="areas"]')
		.evaluate((element) => element.scrollIntoView({ block: "start" }));
}

const dialogAt = (page: Page, position: number, size: number) =>
	page.getByRole("dialog", {
		name: new RegExp(`^Tutorial · ${position} de ${size}$`),
	});

async function expectInsideWindow(page: Page, balloon: Locator) {
	await expect
		.poll(
			async () => {
				const box = await balloon.boundingBox();
				const view = page.viewportSize();
				return (
					!!box &&
					!!view &&
					box.x >= 0 &&
					box.y >= 0 &&
					box.x + box.width <= view.width &&
					box.y + box.height <= view.height
				);
			},
			{ message: "the balloon sits whole inside the window" },
		)
		.toBe(true);
}

async function walkChapter(page: Page, sentences: string[], framed = true) {
	for (const [at, sentence] of sentences.entries()) {
		const balloon = dialogAt(page, at + 1, sentences.length);
		await expect(balloon).toBeVisible();
		await expect(balloon).toContainText(sentence);
		if (framed) await expectInsideWindow(page, balloon);
		const last = at === sentences.length - 1;
		const button = page.getByRole("button", {
			name: last ? "Entendi" : "Próximo",
		});
		await expect(button).toBeFocused();
		await button.click();
	}
	await expect(page.getByRole("dialog")).toHaveCount(0);
}

const FIRST = [
	"Cada faixa cria vários andares de uma vez",
	"Cada final vira uma unidade por andar",
	"Dúvida num passo?",
];
const AREAS = ["Cada área comum fica na obra ou num andar só."];
const TYPES = [
	"Tipologia é a lista de cômodos de um tipo de unidade.",
	"As regras dizem qual tipologia cada unidade recebe, por final e andar.",
];
const ADJUSTMENTS = [
	"Um local com outras disciplinas, como a garagem, se ajusta aqui.",
];
const DRAFT = "O rascunho fica guardado até você criar a estrutura.";

test("on a phone each chapter of steps 2 to 5 opens once, on its step, and the create button closes step 5", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "the step-by-step flow exists only on a phone");
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	await page.goto(wizard);
	await walkChapter(page, [...FIRST], false);
	await page.getByLabel("Primeiro andar").fill("1");
	await page.getByLabel("Último andar").fill("4");
	await page.getByLabel("Finais").fill("01, 02");

	const steps: [string, string[]][] = [
		["Áreas comuns", AREAS],
		["Tipologias", TYPES],
		["Disciplinas", ADJUSTMENTS],
		[
			"Prévia",
			["Toque num local da prévia para conferir o que ele vai receber.", DRAFT],
		],
	];
	for (const [step, sentences] of steps) {
		await page.getByRole("button", { name: `Continuar · ${step}` }).click();
		await walkChapter(page, sentences);
	}

	await page.getByRole("button", { name: "Voltar" }).click();
	await page.getByRole("button", { name: "Continuar · Prévia" }).click();
	await expect(
		page.getByRole("button", { name: "Criar estrutura" }),
	).toBeVisible();
	await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("on a desktop each chapter of steps 2 to 4 opens once when its section is reached, and the create button closes step 4", async ({
	page,
	isMobile,
}) => {
	test.skip(isMobile, "the single-page flow exists only on a desktop");
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	await page.goto(wizard);
	await walkChapter(page, [...FIRST, "A prévia mostra o resultado"], false);

	const sections: [string, string[]][] = [
		["areas", AREAS],
		["types", TYPES],
		["disciplines", [...ADJUSTMENTS, DRAFT]],
	];
	for (const [section, sentences] of sections) {
		await expect(
			page.getByRole("button", { name: "Tutorial", exact: true }),
		).toBeFocused();
		await page
			.locator(`[data-tour-section="${section}"]`)
			.evaluate((element) => element.scrollIntoView({ block: "start" }));
		await walkChapter(page, sentences);
	}

	await page
		.locator('[data-tour-section="types"]')
		.evaluate((element) => element.scrollIntoView({ block: "start" }));
	await page.waitForTimeout(600);
	await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("Entendi on a later chapter is seen in another browser of the same person, and Tutorial reopens it on a phone", async ({
	page,
	browser,
	isMobile,
}) => {
	const email = `tutorial-${randomUUID()}@e2e.test`;
	const wizard = await signUpWithAnObra(page, email);
	await page.goto(wizard);
	await walkChapter(
		page,
		isMobile ? [...FIRST] : [...FIRST, "A prévia mostra o resultado"],
	);
	await openAreas(page, isMobile);
	await walkChapter(page, AREAS);
	await page.waitForTimeout(300);

	const other = await browser.newContext({
		viewport: page.viewportSize(),
		extraHTTPHeaders: {
			"x-forwarded-for": `10.${[...randomBytes(3)].join(".")}`,
		},
	});
	try {
		const second = await other.newPage();
		await second.goto("/login");
		await second.getByLabel("E-mail").fill(email);
		await second.getByLabel("Senha", { exact: true }).fill(PASSWORD);
		await second.getByRole("button", { name: "Entrar" }).click();
		await expect(second).toHaveURL("/projects");
		const read = second.waitForResponse(
			async (response) =>
				response.url().endsWith("/api/me/tutorial") &&
				response.request().method() === "GET" &&
				response.ok() &&
				((await response.json()) as { seen: string[] }).seen.includes(
					"structure.areas",
				),
		);
		await second.goto(wizard);
		await read;
		await expect(
			second.getByRole("button", { name: "Tutorial", exact: true }),
		).toBeVisible();
		await openAreas(second, isMobile);
		await second.waitForTimeout(1000);
		await expect(second.getByRole("dialog")).toHaveCount(0);
	} finally {
		await other.close();
	}

	if (isMobile) {
		await page.getByRole("button", { name: "Tutorial", exact: true }).click();
		await expect(dialogAt(page, 1, 1)).toContainText(AREAS[0] ?? "");
	}
});

test("on a phone, a Prévia over the location limit has no façade: its chapter does not open and nothing is saved", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "the Prévia chapter exists only on a phone");
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	const seen = [
		"structure.towers",
		"structure.areas",
		"structure.types",
		"structure.disciplines",
	];
	const writes: unknown[] = [];
	await page.route("**/api/me/tutorial", (route) => {
		if (route.request().method() === "PUT")
			writes.push(route.request().postDataJSON());
		return route.fulfill({ json: { seen } });
	});
	await page.goto(wizard);
	await page.getByLabel("Primeiro andar").fill("1");
	await page.getByLabel("Último andar").fill("200");
	await page.getByLabel("Finais").fill("01, 30");
	for (const step of ["Áreas comuns", "Tipologias", "Disciplinas", "Prévia"]) {
		await page.getByRole("button", { name: `Continuar · ${step}` }).click();
	}

	await expect(
		page.getByText("1 torre · 201 andares · 6000 unidades"),
	).toBeVisible();
	await page.waitForTimeout(1500);
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(
		page.getByRole("button", { name: "Tutorial", exact: true }),
	).toHaveCount(0);
	expect(writes).toEqual([]);
});

test("on a desktop, Tutorial walks every chapter one stop at a time, seen ones included", async ({
	page,
	isMobile,
}) => {
	test.skip(isMobile, "the single-page flow exists only on a desktop");
	const wizard = await signUpWithAnObra(
		page,
		`tutorial-${randomUUID()}@e2e.test`,
	);
	await page.goto(wizard);
	await page.getByRole("button", { name: "Pular" }).click();
	await expect(page.getByRole("dialog")).toHaveCount(0);

	await page.getByRole("button", { name: "Tutorial", exact: true }).click();
	const sentences = [
		...FIRST,
		"A prévia mostra o resultado",
		...AREAS,
		...TYPES,
		...ADJUSTMENTS,
		DRAFT,
	];
	for (const [at, sentence] of sentences.entries()) {
		await expect(dialogAt(page, at + 1, sentences.length)).toContainText(
			sentence,
		);
		const last = at === sentences.length - 1;
		await page
			.getByRole("button", { name: last ? "Entendi" : "Próximo" })
			.click();
	}
	await expect(page.getByRole("dialog")).toHaveCount(0);
});
