import {
	type CreateDiscipline,
	type CreateStructureRequest,
	DISCIPLINE_LIMIT_REACHED,
	DISCIPLINE_NAME_TAKEN,
	type Discipline,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { readStructureDraft, structureDraftKey } from "@/features/structure";
import { json, problem, renderAt, signedIn } from "@/test/renderApp";
import { expiringServer, signInAgain } from "@/test/sessionExpiry";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";
import {
	addButton,
	countsOf,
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

const GESSO = "0190a000-0000-7000-8000-0000000000a1";
const AETHER = "0190a000-0000-7000-8000-0000000000a2";
const TAKEN = "Gesso já existe nesta obra.";
const LIMIT = "Esta obra já tem 10 disciplinas extras, o máximo.";
const CONNECTION_FAILURE = /Não foi possível criar a estrutura/;

const nameTaken = (disciplineId = GESSO) =>
	problem(409, DISCIPLINE_NAME_TAKEN, { name: "Gesso", disciplineId });
const limitReached = () => problem(409, DISCIPLINE_LIMIT_REACHED);

type Refusal = (disciplineId?: string) => Promise<Response>;

function seedGesso(...more: CreateDiscipline[]) {
	seedDraft((draft) => {
		const range = draft.towers[0]?.ranges[0];
		if (!range) throw new Error("missing range");
		range.first = "1";
		range.last = "2";
		range.finals = "01";
		return {
			...draft,
			disciplines: [
				{ id: GESSO, name: "Gesso", appliesEverywhere: true },
				...more,
			],
		};
	});
}

function openRefusing(
	refusal: Refusal,
	options: { refusing?: Discipline[]; path?: string } = {},
) {
	const catalog = baseCatalog();
	const api = wizardApi({
		create: (body, attempt) => {
			if (attempt > 1) return json({ counts: countsOf(body) }, 201);
			catalog.push(...(options.refusing ?? []));
			return refusal();
		},
	});
	open(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog }).handler,
			api.handler,
		),
		options.path,
	);
	return { api };
}

const disciplinesStep = () =>
	within(screen.getByRole("region", { name: "Disciplinas" }));
const stepAlert = () => disciplinesStep().getByRole("alert");

const takeOutButton = (name: string) =>
	screen.getByRole("button", { name: `Tirar a disciplina ${name}` });
const takeOut = (name: string) => user.click(takeOutButton(name));

function draftRow(name: string) {
	const row = takeOutButton(name).closest("li");
	if (!row) throw new Error(`no row for the draft ${name}`);
	return row;
}
const gessoRow = () => draftRow("Gesso");

const storedDraft = (towerId?: string) =>
	readStructureDraft(structureDraftKey(signedIn.user.id, OBRA.id, towerId));

async function refuseOnCreate(refusal: Refusal, refusing?: Discipline[]) {
	seedGesso();
	const opened = openRefusing(refusal, refusing ? { refusing } : {});
	const before = storedDraft()?.draft;
	await user.click(await createButton());
	await waitFor(() => expect(opened.api.sent).toHaveLength(1));
	return { ...opened, before };
}

test("a taken discipline name shows on the draft discipline, focused, with the draft whole and the project's own Gesso beside it without a way to take it out", async () => {
	const { before } = await refuseOnCreate(nameTaken, [
		catalogDiscipline("Gesso"),
	]);

	await waitFor(() => expect(gessoRow()).toHaveFocus());
	expect(gessoRow()).toHaveAccessibleDescription(TAKEN);
	expect(within(gessoRow()).getByText(TAKEN)).toBeInTheDocument();
	expect(screen.queryByText(CONNECTION_FAILURE)).not.toBeInTheDocument();
	expect(storedDraft()).toEqual({
		version: expect.any(Number),
		draft: before,
	});
	expect(
		screen.getByRole("textbox", { name: "Último andar" }),
	).toHaveDisplayValue("2");
	expect(await createButton()).toBeEnabled();
	await waitFor(() => expect(screen.getAllByText("Gesso")).toHaveLength(2));
	expect(
		screen.getAllByRole("button", { name: /^Tirar a disciplina / }),
	).toHaveLength(1);
});

test.each([
	["a taken name", nameTaken, gessoRow, TAKEN],
	["the limit", limitReached, stepAlert, LIMIT],
])(
	"on a phone, %s met on Prévia goes to the Disciplinas step, takes the focus and stays after walking the steps",
	async (_case, refusal, refused, text) => {
		setViewport("phone");
		seedGesso();
		const { api } = openRefusing(refusal);
		await toStepOnPhone("Prévia");
		await user.click(await createButton());
		await waitFor(() => expect(api.sent).toHaveLength(1));

		expect(
			await screen.findByRole("heading", { level: 2, name: "Disciplinas" }),
		).toBeInTheDocument();
		await waitFor(() => expect(refused()).toHaveFocus());
		expect(refused()).toHaveTextContent(text);
		for (const _step of [1, 2, 3]) {
			await user.click(screen.getByRole("button", { name: "Voltar" }));
		}
		await toStepOnPhone("Disciplinas");
		expect(refused()).toHaveTextContent(text);
	},
);

test.each([
	["the discipline limit", limitReached, LIMIT],
	[
		"a taken name refused without the draft discipline's id",
		() => problem(409, DISCIPLINE_NAME_TAKEN, { name: "Gesso" }),
		TAKEN,
	],
])(
	"%s shows in an alert at the top of the step, focused, with the draft whole, and the project's disciplines are read again",
	async (_case, refusal, text) => {
		const { before } = await refuseOnCreate(refusal, [
			catalogDiscipline("Forro"),
		]);

		const alert = await disciplinesStep().findByRole("alert");
		expect(alert).toHaveTextContent(text);
		await waitFor(() => expect(alert).toHaveFocus());
		expect(screen.queryByText(CONNECTION_FAILURE)).not.toBeInTheDocument();
		expect(storedDraft()).toEqual({
			version: expect.any(Number),
			draft: before,
		});
		expect(gessoRow()).not.toHaveAccessibleDescription();
		expect(await screen.findByText("Forro")).toBeInTheDocument();
	},
);

test("discarding a restored draft the limit refused also clears the alert", async () => {
	await refuseOnCreate(limitReached);
	await disciplinesStep().findByRole("alert");

	await user.click(screen.getByRole("button", { name: "Descartar rascunho" }));
	await user.click(await screen.findByRole("button", { name: "Descartar" }));

	await waitFor(() => expect(storedDraft()).toBeUndefined());
	expect(screen.getByRole("textbox", { name: "Último andar" })).toHaveValue("");
	expect(screen.queryByText(LIMIT)).not.toBeInTheDocument();
});

test("a taken name shows and Criar estrutura is back while the project's disciplines are still being read again", async () => {
	seedGesso();
	let refused = false;
	const api = wizardApi({
		create: () => {
			refused = true;
			return nameTaken();
		},
	});
	const stalled = (url: URL) =>
		refused && url.pathname === `/api/projects/${OBRA.id}/disciplines`
			? new Promise<Response>(() => {})
			: undefined;
	open(
		combine(
			stalled,
			catalogApi(OBRA.id, emptyStructure, {}).handler,
			api.handler,
		),
	);
	await user.click(await createButton());

	await waitFor(() => expect(gessoRow()).toHaveFocus());
	expect(await createButton()).toBeEnabled();
});

test("a taken name the API spells differently shows on the refused draft discipline and stays until that one is taken out", async () => {
	const message = "Aether já existe nesta obra.";
	seedGesso({ id: AETHER, name: "Æther", appliesEverywhere: true });
	const { api } = openRefusing(() =>
		problem(409, DISCIPLINE_NAME_TAKEN, {
			name: "Aether",
			disciplineId: AETHER,
		}),
	);
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));

	await waitFor(() => expect(draftRow("Æther")).toHaveFocus());
	expect(draftRow("Æther")).toHaveAccessibleDescription(message);
	await takeOut("Gesso");
	expect(draftRow("Æther")).toHaveAccessibleDescription(message);
	await takeOut("Æther");
	expect(screen.queryByText(message)).not.toBeInTheDocument();
});

test.each([
	["a taken name", nameTaken, TAKEN],
	["the limit", limitReached, LIMIT],
])(
	"after %s, the error stays through other edits, and taking the refused discipline out clears it and Criar estrutura sends without it",
	async (_case, refusal, text) => {
		const { api } = await refuseOnCreate(refusal);
		expect(await screen.findByText(text)).toBeInTheDocument();

		await typeInto("Último andar", "3");
		expect(screen.getByText(text)).toBeInTheDocument();
		await takeOut("Gesso");
		expect(screen.queryByText(text)).not.toBeInTheDocument();
		await user.click(await createButton());

		await waitFor(() => expect(api.sent).toHaveLength(2));
		expect(api.sent[0]?.disciplines).toEqual([
			{ id: GESSO, name: "Gesso", appliesEverywhere: true },
		]);
		expect(api.sent[1]?.disciplines).toEqual([]);
	},
);

const newDialog = () => screen.getByRole("dialog", { name: "Nova disciplina" });

async function createGesso() {
	await user.click(
		await screen.findByRole("button", { name: "Nova disciplina" }),
	);
	await user.type(
		within(newDialog()).getByRole("textbox", { name: "Nome" }),
		"Gesso",
	);
	await user.click(
		within(newDialog()).getByRole("radio", {
			name: "Em todas as unidades e áreas comuns",
		}),
	);
	await user.click(within(newDialog()).getByRole("button", { name: "Criar" }));
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Nova disciplina" }),
		).not.toBeInTheDocument(),
	);
}

async function adjustFloor(floor: string, ...uncheck: string[]) {
	await user.click(
		await screen.findByRole("button", { name: "Ajustar disciplinas" }),
	);
	const batch = within(
		await screen.findByRole("dialog", { name: "Disciplinas em lote" }),
	);
	await user.selectOptions(
		batch.getByRole("combobox", { name: "Andar" }),
		floor,
	);
	for (const name of uncheck) {
		await user.click(batch.getByRole("checkbox", { name }));
	}
	await user.click(batch.getByRole("button", { name: /^Aplicar/ }));
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument(),
	);
}

const sentGesso = (sent: Pick<CreateStructureRequest, "disciplines">[]) =>
	sent[0]?.disciplines;

async function expectRestored(adjustment: string) {
	expect(await screen.findByText("Gesso")).toBeInTheDocument();
	expect(await screen.findByText(adjustment)).toBeInTheDocument();
	expect(screen.getByText("Desliga Hidráulica.")).toBeInTheDocument();
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
}

test("a session that expires on Criar estrutura brings back Gesso with its id and the 2nd floor adjustment, with no dialog open", async () => {
	const api = wizardApi();
	const server = expiringServer(
		combine(catalogApi(OBRA.id, emptyStructure, {}).handler, api.handler),
	);
	renderAt(WIZARD_PATH);
	await describeTower("2", "01");
	await createGesso();
	await adjustFloor("2º andar", "Hidráulica");
	expect(screen.getByText("2º andar, Torre A · 1 local")).toBeInTheDocument();
	const id = storedDraft()?.draft.disciplines[0]?.id;
	expect(id).toBeDefined();

	server.expireNextWrite();
	await user.click(await createButton());
	await signInAgain();

	await expectRestored("2º andar, Torre A · 1 local");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(sentGesso(api.sent)).toEqual([
		{ id, name: "Gesso", appliesEverywhere: true },
	]);
});

test("adding floors, a session that expires on Adicionar brings back Gesso with its id and the 12th floor adjustment, with no dialog open", async () => {
	const api = scenario();
	const server = expiringServer(
		combine(catalogApi(OBRA.id, api.structure, {}).handler, api.handler),
	);
	renderAt(pathFor(api.towerB.id));
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01");
	await dropRule(2);
	await createGesso();
	await adjustFloor("12º andar", "Hidráulica");
	expect(screen.getByText("12º andar, Torre B · 2 locais")).toBeInTheDocument();
	const id = storedDraft(api.towerB.id)?.draft.disciplines[0]?.id;
	expect(id).toBeDefined();

	server.expireNextWrite();
	await user.click(await addButton());
	await signInAgain();

	await expectRestored("12º andar, Torre B · 2 locais");
	await user.click(await addButton());
	await waitFor(() => expect(api.created).toHaveLength(1));
	expect(sentGesso(api.created)).toEqual([
		{ id, name: "Gesso", appliesEverywhere: true },
	]);
});

test.each([
	["a taken name", nameTaken, TAKEN],
	["the limit", limitReached, LIMIT],
])(
	"adding floors, after %s the refusal takes the focus and Adicionar sends again without Gesso",
	async (_case, refusal, text) => {
		const api = scenario({
			create: (body, attempt) =>
				attempt === 1 ? refusal(body.disciplines?.[0]?.id) : undefined,
		});
		open(
			combine(catalogApi(OBRA.id, api.structure, {}).handler, api.handler),
			pathFor(api.towerB.id),
		);
		await typeInto("Último andar", "12");
		await typeInto("Finais", "01");
		await dropRule(2);
		await createGesso();
		await user.click(await addButton());

		const message = await screen.findByText(text);
		await waitFor(() =>
			expect(message.closest('[tabindex="-1"]')).toHaveFocus(),
		);
		expect(screen.queryByText(CONNECTION_FAILURE)).not.toBeInTheDocument();
		await takeOut("Gesso");
		expect(screen.queryByText(text)).not.toBeInTheDocument();
		await user.click(await addButton());

		await waitFor(() => expect(api.created).toHaveLength(2));
		expect(api.created[1]?.disciplines).toEqual([]);
	},
);

test("taking a draft discipline out takes it out of the adjustment rows", async () => {
	open(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}).handler,
			wizardApi().handler,
		),
	);
	await describeTower("2", "01");
	await createGesso();
	await adjustFloor("2º andar", "Hidráulica", "Gesso");
	expect(screen.getByText("Desliga Hidráulica e Gesso.")).toBeInTheDocument();
	const gesso = storedDraft()?.draft.disciplines[0]?.id;
	expect(storedDraft()?.draft.adjustments[0]?.off).toContain(gesso);

	await takeOut("Gesso");

	expect(screen.getByText("2º andar, Torre A · 1 local")).toBeInTheDocument();
	expect(screen.getByText("Desliga Hidráulica.")).toBeInTheDocument();
	expect(screen.queryByText(/Gesso/)).not.toBeInTheDocument();
	expect(storedDraft()?.draft.adjustments[0]?.off).not.toContain(gesso);
});
