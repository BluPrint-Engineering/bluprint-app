import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { ApiHandler } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";
import {
	createButton,
	describeTower,
	OBRA,
	open,
	pathFor,
	scenario,
	seedDraft,
	toStepOnPhone,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
});

const FAILURE =
	"Não foi possível carregar as disciplinas. Confira sua conexão e tente de novo.";

function disciplineRow(name: string) {
	const row = screen
		.getAllByRole("listitem")
		.find((item) => within(item).queryByText(name));
	if (!row) throw new Error(`no row for ${name}`);
	return within(row);
}

function expectRow(
	name: string,
	{ applies, standard }: { applies: string; standard: boolean },
) {
	const row = disciplineRow(name);
	expect(row.getByText(applies)).toBeInTheDocument();
	if (standard) expect(row.getByText("Padrão")).toBeInTheDocument();
	else expect(row.queryByText("Padrão")).not.toBeInTheDocument();
}

function failingCatalog() {
	const state = { failing: true };
	const handler: ApiHandler = (url, init) => {
		if (url.pathname !== `/api/projects/${OBRA.id}/disciplines`) {
			return undefined;
		}
		return state.failing
			? new Response(null, { status: 500 })
			: catalogApi(OBRA.id, emptyStructure, {}).handler(url, init);
	};
	return { state, handler };
}

test("shows project disciplines and their defaults without General", async () => {
	const catalog = [
		...baseCatalog(),
		catalogDiscipline("Pintura"),
		catalogDiscipline("Piscina", { appliesEverywhere: false }),
	];
	open(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog }).handler,
			wizardApi().handler,
		),
	);
	const section = await screen.findByRole("region", { name: "Disciplinas" });
	const list = within(section);
	expect(await list.findByText("Pintura")).toBeInTheDocument();
	expectRow("Hidráulica", {
		applies: "Em todos os locais",
		standard: true,
	});
	expectRow("Elétrica", {
		applies: "Em todos os locais",
		standard: true,
	});
	expectRow("Pintura", {
		applies: "Em todas as unidades e áreas comuns",
		standard: false,
	});
	expectRow("Piscina", { applies: "Só onde for ligada", standard: false });
	expect(list.queryByText("Geral")).not.toBeInTheDocument();
	expect(list.getByText("Nenhum ajuste.")).toBeInTheDocument();
	expect(
		list.getByText("Andares e torres começam só com Hidráulica e Elétrica."),
	).toBeInTheDocument();
	const help =
		"Geral vale em todo local e não entra na lista. Depois de criar, ligue ou desligue disciplinas em cada local ou em lote. A escolha de onde uma disciplina vale fica definida na criação. Cor e planta própria se ajustam na configuração.";
	expect(list.queryByText(help)).not.toBeInTheDocument();
	expect(
		list.queryByText(
			"Depois de criar, ligue ou desligue disciplinas em cada local ou em lote. A escolha de onde uma disciplina vale fica definida na criação. Cor e planta própria se ajustam na configuração.",
		),
	).not.toBeInTheDocument();
	expect(
		list.queryByText(/Unidades e áreas comuns novas começam/),
	).not.toBeInTheDocument();
	await user.click(list.getByRole("button", { name: "Ajuda: Disciplinas" }));
	expect(list.getByText(help)).toBeInTheDocument();
});

test("a restored discipline appears and is sent with its draft id", async () => {
	const id = "0190a000-0000-7000-8000-000000000099";
	seedDraft((draft) => ({
		...draft,
		disciplines: [{ id, name: "Gesso", appliesEverywhere: true }],
	}));
	const api = wizardApi();
	open(combine(catalogApi(OBRA.id, emptyStructure, {}).handler, api.handler));
	expect(await screen.findByText("Gesso")).toBeInTheDocument();
	expectRow("Gesso", {
		applies: "Em todas as unidades e áreas comuns",
		standard: false,
	});
	await describeTower("1", "01");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual([
		{ id, name: "Gesso", appliesEverywhere: true },
	]);
});

test("the discipline step appears in add floors on the phone and returns to typologies", async () => {
	setViewport("phone");
	const api = scenario();
	open(
		combine(catalogApi(OBRA.id, api.structure, {}).handler, api.handler),
		pathFor(api.towerB.id),
	);
	await screen.findByText("Passo 1 de 4");
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01");
	await toStepOnPhone("Disciplinas");
	expect(screen.getByText("Passo 3 de 4")).toBeInTheDocument();
	expect(await screen.findByText("Hidráulica")).toBeInTheDocument();
	expect(screen.getAllByText("Padrão")).toHaveLength(2);
	await user.click(screen.getByRole("button", { name: "Voltar" }));
	expect(
		screen.getByRole("heading", { name: "Tipologias" }),
	).toBeInTheDocument();
});

test("a catalog failure does not prevent creating the structure", async () => {
	const catalog = failingCatalog();
	const api = wizardApi();
	open(combine(catalog.handler, api.handler));
	const section = within(
		await screen.findByRole("region", { name: "Disciplinas" }),
	);
	expect(await section.findByText(FAILURE)).toBeInTheDocument();
	await describeTower("1", "01");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
});

test("retrying a failed catalog lists the project disciplines", async () => {
	const catalog = failingCatalog();
	open(combine(catalog.handler, wizardApi().handler));
	const section = within(
		await screen.findByRole("region", { name: "Disciplinas" }),
	);
	expect(await section.findByText(FAILURE)).toBeInTheDocument();
	catalog.state.failing = false;
	await user.click(section.getByRole("button", { name: "Tentar de novo" }));
	expect(await section.findByText("Hidráulica")).toBeInTheDocument();
	expectRow("Elétrica", {
		applies: "Em todos os locais",
		standard: true,
	});
	expect(section.queryByText(FAILURE)).not.toBeInTheDocument();
});

test("a catalog failure still lists the draft disciplines", async () => {
	seedDraft((draft) => ({
		...draft,
		disciplines: [
			{
				id: "0190a000-0000-7000-8000-000000000097",
				name: "Gesso",
				appliesEverywhere: true,
			},
		],
	}));
	open(combine(failingCatalog().handler, wizardApi().handler));
	const section = within(
		await screen.findByRole("region", { name: "Disciplinas" }),
	);
	expect(await section.findByText(FAILURE)).toBeInTheDocument();
	expectRow("Gesso", {
		applies: "Em todas as unidades e áreas comuns",
		standard: false,
	});
});

test("restored adjustments to a project discipline reach the creation request", async () => {
	const id = "0190a000-0000-7000-8000-000000000098";
	seedDraft((draft) => {
		const tower = draft.towers[0];
		if (!tower?.ranges[0]) throw new Error("missing tower");
		tower.ranges[0].first = "1";
		tower.ranges[0].last = "1";
		tower.ranges[0].finals = "01";
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "marked" },
				addresses: [`tower:${tower.key}:floor:1:unit:1`],
				on: [],
				off: [id],
			},
		];
		return draft;
	});
	const catalog = [...baseCatalog(), catalogDiscipline("Pintura", { id })];
	const api = wizardApi();
	open(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog }).handler,
			api.handler,
		),
	);
	await screen.findByText("Pintura");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(
		api.sent[0]?.locations.find((location) => location.name === "101")
			?.disciplines,
	).toEqual([{ disciplineId: id, applies: false }]);
});
