import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
	combine,
	emptyStructure,
} from "@/test/structureApi";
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
	expect(list.getByText("Piscina")).toBeInTheDocument();
	expect(list.getAllByText("Padrão")).toHaveLength(2);
	expect(list.getByText("Só onde for ligada")).toBeInTheDocument();
	expect(list.queryByText("Geral")).not.toBeInTheDocument();
	expect(
		list.getByText(
			"Nenhum ajuste. Cada local começa com suas disciplinas padrão.",
		),
	).toBeInTheDocument();
	expect(
		list.getByText(
			"Unidades e áreas comuns novas começam com as disciplinas que valem na obra toda. Andares e torres começam só com Hidráulica e Elétrica. Geral não entra na lista.",
		),
	).toBeInTheDocument();
	expect(
		list.getByText(
			"Depois de criar, ligue ou desligue disciplinas em cada local ou em lote. A escolha de onde uma disciplina vale fica definida na criação. Cor e planta própria se ajustam na configuração.",
		),
	).toBeInTheDocument();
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
	const api = wizardApi();
	open(
		combine(
			(url) =>
				url.pathname === `/api/projects/${OBRA.id}/disciplines`
					? new Response(null, { status: 500 })
					: undefined,
			api.handler,
		),
	);
	await describeTower("1", "01");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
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
