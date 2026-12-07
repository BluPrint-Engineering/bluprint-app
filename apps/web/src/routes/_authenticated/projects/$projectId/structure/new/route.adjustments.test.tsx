import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { readStructureDraft, writeStructureDraft } from "@/features/structure";
import type { WizardDraft } from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import type { ApiHandler } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";
import {
	addButton,
	checkHall,
	createButton,
	describeTower,
	dropRule,
	OBRA,
	open,
	pathFor,
	scenario,
	seedDraft,
	toStepOnPhone,
	typeInto,
	user,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
});

const CATALOG = [...baseCatalog(), catalogDiscipline("Pintura")];

function idOf(name: string) {
	const found = CATALOG.find((discipline) => discipline.name === name);
	if (!found) throw new Error(`no discipline ${name}`);
	return found.id;
}

function recorded(inner: ApiHandler) {
	const requests: string[] = [];
	const handler: ApiHandler = (url, init) => {
		requests.push(`${init?.method ?? "GET"} ${url.pathname}`);
		return inner(url, init);
	};
	return { handler, requests };
}

function openWizard() {
	const api = wizardApi();
	const catalog = recorded(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
	);
	open(catalog.handler);
	return { ...api, requests: catalog.requests };
}

const batch = () => screen.getByRole("dialog", { name: "Disciplinas em lote" });
const inBatch = () => within(batch());
const batchGone = () =>
	waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument(),
	);
const adjustButton = () =>
	screen.findByRole("button", { name: "Ajustar disciplinas" });

async function openBatch() {
	await screen.findByText("Pintura");
	await user.click(await adjustButton());
	await screen.findByRole("dialog", { name: "Disciplinas em lote" });
}

async function applyOnFloor(floor: string, ...uncheck: string[]) {
	await openBatch();
	await user.selectOptions(
		inBatch().getByRole("combobox", { name: "Andar" }),
		floor,
	);
	for (const name of uncheck) {
		await user.click(inBatch().getByRole("checkbox", { name }));
	}
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
}

async function applyOnTower(...uncheck: string[]) {
	await openBatch();
	await user.click(inBatch().getByRole("radio", { name: "Uma torre" }));
	for (const name of uncheck) {
		await user.click(inBatch().getByRole("checkbox", { name }));
	}
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
}

async function describeTwoFloors() {
	await describeTower("2", "01, 02");
	await checkHall();
}

const OFF_PLUMBING_AND_PAINTING = [
	{ disciplineId: idOf("Hidráulica"), applies: false },
	{ disciplineId: idOf("Pintura"), applies: false },
];

type Sent = ReturnType<typeof wizardApi>["sent"];

const disciplinesOf = (sent: Sent, name: string) =>
	sent[0]?.locations.find((location) => location.name === name)?.disciplines;

function seedTower(change: (draft: WizardDraft) => void = () => undefined) {
	return seedDraft((draft) => {
		const tower = draft.towers[0];
		const range = tower?.ranges[0];
		if (!tower || !range) throw new Error("missing tower");
		range.first = "1";
		range.last = "2";
		range.finals = "01, 02";
		tower.hall = true;
		change(draft);
		return draft;
	});
}

const unitAt = (draft: WizardDraft, floor: number, final: number) =>
	`tower:${draft.towers[0]?.key}:floor:${floor}:unit:${final}`;

function paintingOffAt101(draft: WizardDraft) {
	draft.adjustments = [
		{
			key: "adjustment-1",
			target: { kind: "marked" },
			addresses: [unitAt(draft, 1, 1)],
			on: [],
			off: [idOf("Pintura")],
		},
	];
}

const ATTEMPT_ID = "01900000-0000-7000-8000-000000000001";

function seedUncertainAttempt(key: string) {
	const stored = readStructureDraft(key);
	if (!stored) throw new Error("missing draft");
	writeStructureDraft(key, {
		...stored,
		attempt: { ids: { first: ATTEMPT_ID }, firstLocationId: ATTEMPT_ID },
	});
}

const CATALOG_FAILURE =
	"Não foi possível carregar as disciplinas. Confira sua conexão e tente de novo.";

function failingCatalog() {
	const state = { failing: true };
	const handler: ApiHandler = (url, init) => {
		if (url.pathname !== `/api/projects/${OBRA.id}/disciplines`) {
			return undefined;
		}
		return state.failing
			? new Response(null, { status: 500 })
			: catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler(
					url,
					init,
				);
	};
	return { state, handler };
}

test("an adjustment on the 2nd floor reaches 201, 202 and the Hall and shows as a row", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	expect(screen.getByText("2º andar, Torre A · 3 locais")).toBeInTheDocument();
	expect(screen.getByText("Desliga Hidráulica e Pintura.")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "201")).toEqual(OFF_PLUMBING_AND_PAINTING);
	expect(disciplinesOf(api.sent, "202")).toEqual(OFF_PLUMBING_AND_PAINTING);
	expect(
		api.sent[0]?.locations
			.filter((location) => location.name === "Hall")
			.map((location) => location.disciplines),
	).toEqual([undefined, OFF_PLUMBING_AND_PAINTING]);
	expect(disciplinesOf(api.sent, "101")).toBeUndefined();
});

test("widening the finals gives the new units the default and keeps the row at 3 locations", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	await typeInto("Finais", "01, 04");
	await user.tab();
	expect(screen.getByText("2º andar, Torre A · 3 locais")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "201")).toEqual(OFF_PLUMBING_AND_PAINTING);
	expect(disciplinesOf(api.sent, "203")).toBeUndefined();
	expect(disciplinesOf(api.sent, "204")).toBeUndefined();
});

test("a discipline created for the whole works after the adjustment leaves 201 with Elétrica and Gesso", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	await openBatch();
	await user.click(inBatch().getByRole("button", { name: "Nova disciplina" }));
	await user.type(screen.getByRole("textbox", { name: "Nome" }), "Gesso");
	await user.click(screen.getByRole("radio", { name: /Na obra toda/ }));
	await user.click(screen.getByRole("button", { name: "Criar" }));
	await user.click(inBatch().getByRole("button", { name: "Cancelar" }));
	await batchGone();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual([
		{ id: expect.any(String), name: "Gesso", appliesEverywhere: true },
	]);
	expect(disciplinesOf(api.sent, "201")).toEqual(OFF_PLUMBING_AND_PAINTING);
});

test("an adjustment on the tower leaves a common area of the works alone", async () => {
	seedTower((current) => {
		current.projectAreas = [{ key: "garage", name: "Garagem", typology: null }];
	});
	const api = openWizard();
	await applyOnTower("Pintura");
	expect(screen.getByText("Torre única · 7 locais")).toBeInTheDocument();
	expect(screen.getByText("Desliga Pintura.")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	const off = [{ disciplineId: idOf("Pintura"), applies: false }];
	expect(disciplinesOf(api.sent, "201")).toEqual(off);
	expect(disciplinesOf(api.sent, "Garagem")).toBeUndefined();
});

test("taking an adjustment out undoes only what it did", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	await applyOnTower("Pintura", "Pintura");
	expect(screen.getByText("Torre única · 7 locais")).toBeInTheDocument();
	await user.click(
		screen.getByRole("button", { name: "Tirar o ajuste de 2º andar, Torre A" }),
	);
	expect(screen.queryByText("2º andar, Torre A · 3 locais")).toBeNull();
	expect(screen.getByText("Torre única · 7 locais")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	const offPainting = [{ disciplineId: idOf("Pintura"), applies: false }];
	expect(disciplinesOf(api.sent, "201")).toEqual(offPainting);
	expect(disciplinesOf(api.sent, "101")).toEqual(offPainting);
});

test("shortening the range until the 2nd floor is gone drops its adjustment on leaving the field", async () => {
	openWizard();
	await describeTwoFloors();
	await applyOnFloor("2º andar", "Hidráulica");
	expect(screen.getByText("2º andar, Torre A · 3 locais")).toBeInTheDocument();
	await typeInto("Último andar", "1");
	await user.tab();
	await waitFor(() =>
		expect(screen.queryByText(/^2º andar, Torre A/)).not.toBeInTheDocument(),
	);
	expect(
		screen.getByText(
			"Nenhum ajuste. Cada local começa com suas disciplinas padrão.",
		),
	).toBeInTheDocument();
});

test("the floor selector offers the floors of the draft and nothing else", async () => {
	openWizard();
	await describeTwoFloors();
	await openBatch();
	const floors = inBatch().getByRole("combobox", { name: "Andar" });
	expect(
		within(floors)
			.getAllByRole("option")
			.map((option) => option.textContent),
	).toEqual(["Térreo", "1º andar", "2º andar"]);
	expect(
		inBatch().getByText(
			"O lote muda as unidades e áreas comuns dali. A lista do próprio andar ou torre não muda.",
		),
	).toBeInTheDocument();
});

test("without any floor the button is a disabled Aplicar", async () => {
	openWizard();
	await openBatch();
	expect(
		inBatch().getByText("Esta obra ainda não tem torre."),
	).toBeInTheDocument();
	expect(inBatch().getByRole("button", { name: "Aplicar" })).toBeDisabled();
});

test("the button counts the locations it will reach", async () => {
	openWizard();
	await describeTwoFloors();
	await openBatch();
	await user.selectOptions(
		inBatch().getByRole("combobox", { name: "Andar" }),
		"1º andar",
	);
	expect(inBatch().getByRole("button", { name: /^Aplicar/ })).toHaveTextContent(
		"Aplicar a 3 locais",
	);
	await user.selectOptions(
		inBatch().getByRole("combobox", { name: "Andar" }),
		"Térreo",
	);
	expect(inBatch().getByRole("button", { name: /^Aplicar/ })).toHaveTextContent(
		"Aplicar a 1 local",
	);
});

test("a new discipline made inside the batch comes back checked with the other boxes as they were", async () => {
	const api = openWizard();
	await describeTwoFloors();
	await openBatch();
	await user.click(inBatch().getByRole("checkbox", { name: "Hidráulica" }));
	await user.click(inBatch().getByRole("button", { name: "Nova disciplina" }));
	await user.type(screen.getByRole("textbox", { name: "Nome" }), "Gesso");
	await user.click(screen.getByRole("radio", { name: /Só onde for ligada/ }));
	await user.click(screen.getByRole("button", { name: "Criar" }));
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Nova disciplina" }),
		).not.toBeInTheDocument(),
	);
	expect(inBatch().getByRole("checkbox", { name: "Gesso" })).toBeChecked();
	expect(
		inBatch().getByRole("checkbox", { name: "Hidráulica" }),
	).not.toBeChecked();
	expect(inBatch().getByRole("checkbox", { name: "Elétrica" })).toBeChecked();
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
	expect(
		screen.getByText("Liga Gesso. Desliga Hidráulica."),
	).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual([
		{ id: expect.any(String), name: "Gesso", appliesEverywhere: false },
	]);
});

test("applying sends nothing, and the adjustment survives a reload while the batch stays closed", async () => {
	const api = openWizard();
	await describeTwoFloors();
	const before = [...api.requests];
	await applyOnFloor("2º andar", "Hidráulica", "Pintura");
	expect(api.requests).toEqual(before);
	expect(api.requests.filter((request) => request.startsWith("POST"))).toEqual(
		[],
	);
	cleanup();
	openWizard();
	expect(
		await screen.findByText("2º andar, Torre A · 3 locais"),
	).toBeInTheDocument();
	expect(screen.getByText("Desliga Hidráulica e Pintura.")).toBeInTheDocument();
	expect(
		screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
	).not.toBeInTheDocument();
});

test("closing the batch returns focus to Ajustar disciplinas, and closing Nova disciplina returns it to the button inside the batch", async () => {
	openWizard();
	await describeTwoFloors();
	await openBatch();
	await user.click(inBatch().getByRole("button", { name: "Nova disciplina" }));
	await user.click(screen.getByRole("button", { name: "Cancelar" }));
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Nova disciplina" }),
		).not.toBeInTheDocument(),
	);
	await waitFor(() =>
		expect(
			inBatch().getByRole("button", { name: "Nova disciplina" }),
		).toHaveFocus(),
	);
	await user.click(inBatch().getByRole("button", { name: "Cancelar" }));
	await batchGone();
	await waitFor(() =>
		expect(
			screen.getByRole("button", { name: "Ajustar disciplinas" }),
		).toHaveFocus(),
	);
});

test("a stored adjustment of marked locations is labelled with their names up to three", async () => {
	seedTower((draft) => {
		draft.projectAreas = [
			{ key: "garage", name: "Garagem", typology: null },
			{ key: "party", name: "Salão de festas", typology: null },
		];
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "marked" },
				addresses: ["project:area:garage", "project:area:party"],
				on: [],
				off: [idOf("Pintura")],
			},
		];
	});
	openWizard();
	expect(
		await screen.findByText("Garagem e Salão de festas · 2 locais"),
	).toBeInTheDocument();
});

test("a stored adjustment of five marked locations is labelled by the count", async () => {
	seedTower((draft) => {
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "marked" },
				addresses: [
					unitAt(draft, 1, 1),
					unitAt(draft, 1, 2),
					unitAt(draft, 2, 1),
					unitAt(draft, 2, 2),
					`tower:${draft.towers[0]?.key}:floor:2:hall`,
				],
				on: [],
				off: [idOf("Pintura")],
			},
		];
	});
	openWizard();
	expect(await screen.findByText("5 locais marcados")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Tirar o ajuste de 5 locais marcados" }),
	).toBeInTheDocument();
});

test("a stored adjustment on a ground floor and one on a tower of several are labelled by place", async () => {
	seedTower((draft) => {
		const first = draft.towers[0];
		if (!first) throw new Error("missing tower");
		draft.towers = [
			first,
			{
				...first,
				key: "tower-90",
				name: "Torre B",
				ranges: [
					{
						key: "range-90",
						first: "1",
						last: "1",
						finals: "01",
						noUnits: false,
					},
				],
			},
		];
		draft.adjustments = [
			{
				key: "adjustment-1",
				target: { kind: "floor", floor: `tower:${first.key}:ground` },
				addresses: [`tower:${first.key}:ground:hall`],
				on: [],
				off: [idOf("Hidráulica")],
			},
			{
				key: "adjustment-2",
				target: { kind: "tower", tower: "tower:tower-90" },
				addresses: ["tower:tower-90:floor:1:unit:1"],
				on: [idOf("Pintura")],
				off: [],
			},
		];
	});
	openWizard();
	expect(
		await screen.findByText("Térreo, Torre A · 1 local"),
	).toBeInTheDocument();
	expect(screen.getByText("Torre B · 1 local")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Tirar o ajuste de Torre B" }),
	).toBeInTheDocument();
});

test("with the disciplines unloaded and an adjustment in the draft, creating stops and asks to retry", async () => {
	const catalog = failingCatalog();
	const api = wizardApi();
	seedTower(paintingOffAt101);
	open(combine(catalog.handler, api.handler));
	await user.click(await createButton());
	const alert = await screen.findAllByText(CATALOG_FAILURE);
	expect(alert.length).toBeGreaterThan(1);
	expect(api.sent).toHaveLength(0);
	catalog.state.failing = false;
	await user.click(
		screen.getAllByRole("button", { name: "Tentar de novo" })[0] as HTMLElement,
	);
	await screen.findByText("Pintura");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "101")).toEqual([
		{ disciplineId: idOf("Pintura"), applies: false },
	]);
});

test("with the disciplines unloaded and no adjustment, creating still works", async () => {
	const api = wizardApi();
	seedTower();
	open(combine(failingCatalog().handler, api.handler));
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
});

test("on a phone, creating without the disciplines and with an adjustment takes the person to the Disciplinas step", async () => {
	setViewport("phone");
	const api = wizardApi();
	seedTower(paintingOffAt101);
	open(combine(failingCatalog().handler, api.handler), WIZARD_PATH);
	await toStepOnPhone("Prévia");
	await user.click(await createButton());
	expect(
		await screen.findByRole("heading", { level: 2, name: "Disciplinas" }),
	).toBeInTheDocument();
	expect(api.sent).toHaveLength(0);
});

test("retrying a creation that was never made, with the disciplines unloaded and an adjustment in the draft, sends nothing and asks to retry", async () => {
	const lookup = { offline: true };
	const api = wizardApi({
		lookup: (served) =>
			lookup.offline ? Promise.reject(new TypeError("offline")) : served(),
	});
	seedUncertainAttempt(seedTower(paintingOffAt101));
	open(combine(failingCatalog().handler, api.handler));
	const uncertain = (
		await screen.findByText("Não foi possível confirmar")
	).closest<HTMLElement>('[role="alert"]');
	if (!uncertain) throw new Error("missing uncertain alert");
	lookup.offline = false;
	await user.click(
		within(uncertain).getByRole("button", { name: "Tentar de novo" }),
	);
	await waitFor(() =>
		expect(screen.getByRole("textbox", { name: "Último andar" })).toBeEnabled(),
	);
	expect(screen.queryByText("Não foi possível confirmar")).toBeNull();
	expect((await screen.findAllByText(CATALOG_FAILURE)).length).toBeGreaterThan(
		1,
	);
	expect(api.sent).toHaveLength(0);
});

test("on a phone, the held create shows the disciplines failure above the bar's buttons and creates once they load", async () => {
	setViewport("phone");
	const catalog = failingCatalog();
	const api = wizardApi();
	seedTower(paintingOffAt101);
	open(combine(catalog.handler, api.handler), WIZARD_PATH);
	await toStepOnPhone("Prévia");
	await user.click(await createButton());
	await screen.findByRole("heading", { level: 2, name: "Disciplinas" });
	await toStepOnPhone("Prévia");
	const failure = await screen.findByText(CATALOG_FAILURE);
	const back = screen.getByRole("button", { name: "Voltar" });
	expect(
		back.compareDocumentPosition(failure) & Node.DOCUMENT_POSITION_PRECEDING,
	).toBeTruthy();
	catalog.state.failing = false;
	await user.click(screen.getByRole("button", { name: "Tentar de novo" }));
	await waitFor(() =>
		expect(screen.queryByText(CATALOG_FAILURE)).not.toBeInTheDocument(),
	);
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(disciplinesOf(api.sent, "101")).toEqual([
		{ disciplineId: idOf("Pintura"), applies: false },
	]);
});

test("adding floors to a tower, an adjustment on the whole tower is labelled with its name", async () => {
	const api = scenario();
	open(
		combine(
			catalogApi(OBRA.id, api.structure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
		pathFor(api.towerB.id),
	);
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01");
	await dropRule(2);
	await applyOnTower("Pintura");
	expect(screen.getByText("Torre B · 4 locais")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Tirar o ajuste de Torre B" }),
	).toBeInTheDocument();
	expect(screen.queryByText(/Torre única/)).not.toBeInTheDocument();
});

test("adding floors to a tower, the batch offers the new floors and the adjustment reaches the request", async () => {
	const api = scenario();
	open(
		combine(
			catalogApi(OBRA.id, api.structure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
		pathFor(api.towerB.id),
	);
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01");
	await dropRule(2);
	await openBatch();
	const floors = inBatch().getByRole("combobox", { name: "Andar" });
	expect(
		within(floors)
			.getAllByRole("option")
			.map((option) => option.textContent),
	).toEqual(["11º andar", "12º andar"]);
	await user.selectOptions(floors, "12º andar");
	await user.click(inBatch().getByRole("checkbox", { name: "Pintura" }));
	await user.click(inBatch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
	expect(screen.getByText("12º andar, Torre B · 2 locais")).toBeInTheDocument();
	await user.click(await addButton());
	await waitFor(() => expect(api.created).toHaveLength(1));
	expect(
		api.created[0]?.locations.find((location) => location.name === "1201")
			?.disciplines,
	).toEqual([{ disciplineId: idOf("Pintura"), applies: false }]);
});
