import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { readStructureDraft, structureDraftKey } from "@/features/structure";
import { type ApiHandler, signedIn } from "@/test/renderApp";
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
	seedDraft,
	toStepOnPhone,
	user,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
});

const LIMIT = "Esta obra já tem 10 disciplinas extras, o máximo.";
const ID = "0190a000-0000-7000-8000-000000000099";

const newButton = () =>
	screen.findByRole("button", { name: "Nova disciplina" });
const dialog = () => screen.getByRole("dialog", { name: "Nova disciplina" });
const nameField = () => within(dialog()).getByRole("textbox", { name: "Nome" });
const choose = (
	label: "Em todas as unidades e áreas comuns" | "Só onde for ligada",
) => user.click(within(dialog()).getByRole("radio", { name: label }));
const confirm = () =>
	user.click(within(dialog()).getByRole("button", { name: "Criar" }));

async function openDialog() {
	await user.click(await newButton());
	await screen.findByRole("dialog", { name: "Nova disciplina" });
}

async function createDiscipline(
	name: string,
	scope: "Em todas as unidades e áreas comuns" | "Só onde for ligada",
) {
	await openDialog();
	await user.type(nameField(), name);
	await choose(scope);
	await confirm();
	await waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Nova disciplina" }),
		).not.toBeInTheDocument(),
	);
}

function row(name: string) {
	const found = screen
		.getAllByRole("listitem")
		.find((item) => within(item).queryByText(name));
	if (!found) throw new Error(`no row for ${name}`);
	return within(found);
}

function openWizard(catalog = baseCatalog()) {
	const api = wizardApi();
	const stub = open(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog }).handler,
			api.handler,
		),
	);
	return { api, ...stub };
}

function writes(fetchMock: ReturnType<typeof openWizard>["fetchMock"]) {
	return fetchMock.mock.calls.filter(
		([, init]) => (init?.method ?? "GET") !== "GET",
	);
}

function extras(count: number) {
	return Array.from({ length: count }, (_, at) =>
		catalogDiscipline(`Extra ${at + 1}`),
	);
}

test("creating is not possible before choosing where the discipline applies", async () => {
	openWizard();
	await openDialog();
	await user.type(nameField(), "Gesso");
	expect(
		within(dialog()).getByRole("button", { name: "Criar" }),
	).toBeDisabled();
	await choose("Em todas as unidades e áreas comuns");
	expect(within(dialog()).getByRole("button", { name: "Criar" })).toBeEnabled();
});

test("a created discipline joins the list with its scope and sends no request", async () => {
	const { fetchMock } = openWizard();
	await screen.findByText("Hidráulica");
	await createDiscipline("Gesso", "Em todas as unidades e áreas comuns");
	await createDiscipline("Sauna", "Só onde for ligada");
	expect(
		row("Gesso").getByText("Em todas as unidades e áreas comuns"),
	).toBeInTheDocument();
	expect(row("Sauna").getByText("Só onde for ligada")).toBeInTheDocument();
	expect(writes(fetchMock)).toEqual([]);
});

test.each([
	["elétrica", "Elétrica já existe nesta obra."],
	["Geral", "Geral vale em todo local e não entra na lista."],
	["   ", "Informe o nome."],
	["A".repeat(61), "Use até 60 caracteres."],
])("the name %j is refused with its text", async (name, text) => {
	const { fetchMock } = openWizard();
	await screen.findByText("Hidráulica");
	await openDialog();
	if (name.trim()) await user.click(nameField());
	await user.type(nameField(), name);
	await choose("Em todas as unidades e áreas comuns");
	await confirm();
	expect(within(dialog()).getByText(text)).toBeInTheDocument();
	expect(writes(fetchMock)).toEqual([]);
});

test("the name of another draft discipline is refused", async () => {
	openWizard();
	await screen.findByText("Hidráulica");
	await createDiscipline("Gesso", "Em todas as unidades e áreas comuns");
	await openDialog();
	await user.type(nameField(), "gesso");
	await choose("Só onde for ligada");
	await confirm();
	expect(
		within(dialog()).getByText("Gesso já existe nesta obra."),
	).toBeInTheDocument();
});

test("the limit phrase replaces the button when the project and the draft add up to 10 extras", async () => {
	seedDraft((draft) => ({
		...draft,
		disciplines: [{ id: ID, name: "Gesso", appliesEverywhere: true }],
	}));
	openWizard([...baseCatalog(), ...extras(9)]);
	expect(await screen.findByText(LIMIT)).toBeInTheDocument();
	expect(
		screen.queryByRole("button", { name: "Nova disciplina" }),
	).not.toBeInTheDocument();
});

test("one less than the limit still offers the button, and the tenth ends it", async () => {
	openWizard([...baseCatalog(), ...extras(9)]);
	await screen.findByText("Extra 9");
	expect(screen.queryByText(LIMIT)).not.toBeInTheDocument();
	await createDiscipline("Gesso", "Em todas as unidades e áreas comuns");
	expect(screen.getByText(LIMIT)).toBeInTheDocument();
	expect(
		screen.queryByRole("button", { name: "Nova disciplina" }),
	).not.toBeInTheDocument();
});

test("a discipline can only be created once the project catalog has loaded", async () => {
	const catalog = { failing: true };
	const failingCatalog: ApiHandler = (url, init) => {
		if (url.pathname !== `/api/projects/${OBRA.id}/disciplines`) {
			return undefined;
		}
		return catalog.failing
			? new Response(null, { status: 500 })
			: catalogApi(OBRA.id, emptyStructure, {}).handler(url, init);
	};
	open(combine(failingCatalog, wizardApi().handler));
	const section = within(
		await screen.findByRole("region", { name: "Disciplinas" }),
	);
	const retry = await section.findByRole("button", { name: "Tentar de novo" });
	expect(
		section.queryByRole("button", { name: "Nova disciplina" }),
	).not.toBeInTheDocument();
	catalog.failing = false;
	await user.click(retry);
	expect(await newButton()).toBeInTheDocument();
});

test("a draft discipline can be taken out and the project ones cannot", async () => {
	openWizard([...baseCatalog(), catalogDiscipline("Pintura")]);
	await screen.findByText("Pintura");
	await createDiscipline("Gesso", "Em todas as unidades e áreas comuns");
	expect(
		screen.getAllByRole("button", { name: /^Tirar a disciplina / }),
	).toHaveLength(1);
	await user.click(
		screen.getByRole("button", { name: "Tirar a disciplina Gesso" }),
	);
	expect(screen.queryByText("Gesso")).not.toBeInTheDocument();
	expect(
		screen.queryByRole("button", { name: /^Tirar a disciplina / }),
	).not.toBeInTheDocument();
	expect(screen.getByText("Pintura")).toBeInTheDocument();
	expect(screen.getByRole("button", { name: "Nova disciplina" })).toHaveFocus();
});

test("taking a discipline out also takes it out of the adjustments", async () => {
	seedDraft((draft) => {
		const tower = draft.towers[0];
		if (!tower?.ranges[0]) throw new Error("missing tower");
		tower.ranges[0].first = "1";
		tower.ranges[0].last = "1";
		tower.ranges[0].finals = "01";
		return {
			...draft,
			disciplines: [{ id: ID, name: "Gesso", appliesEverywhere: true }],
			adjustments: [
				{
					key: "adjustment-1",
					target: { kind: "marked" },
					addresses: [`tower:${tower.key}:floor:1:unit:1`],
					on: [],
					off: [ID],
				},
			],
		};
	});
	const { api } = openWizard();
	await user.click(
		await screen.findByRole("button", { name: "Tirar a disciplina Gesso" }),
	);
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual([]);
	expect(
		api.sent[0]?.locations.find((location) => location.name === "101")
			?.disciplines,
	).toBeUndefined();
});

test("creating the structure sends the created discipline with the same id after a reload", async () => {
	openWizard();
	await screen.findByText("Hidráulica");
	await createDiscipline("Gesso", "Em todas as unidades e áreas comuns");
	const key = structureDraftKey(signedIn.user.id, OBRA.id);
	const stored = readStructureDraft(key)?.draft.disciplines;
	expect(stored).toEqual([
		{
			id: expect.stringMatching(/^[0-9a-f-]{36}$/),
			name: "Gesso",
			appliesEverywhere: true,
		},
	]);
	cleanup();
	const { api } = openWizard();
	expect(await screen.findByText("Gesso")).toBeInTheDocument();
	expect(
		screen.queryByRole("dialog", { name: "Nova disciplina" }),
	).not.toBeInTheDocument();
	await describeTower("1", "01");
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	expect(api.sent[0]?.disciplines).toEqual(stored);
});

test.each([
	[
		"Cancelar",
		() => user.click(screen.getByRole("button", { name: "Cancelar" })),
	],
	[
		"Criar",
		async () => {
			await user.type(nameField(), "Gesso");
			await choose("Em todas as unidades e áreas comuns");
			await confirm();
		},
	],
])(
	"closing with %s returns the focus to the button that opened it",
	async (_label, close) => {
		openWizard();
		await screen.findByText("Hidráulica");
		await openDialog();
		await close();
		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Nova disciplina" }),
			).not.toBeInTheDocument(),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Nova disciplina" }),
			).toHaveFocus(),
		);
	},
);

test("on a phone the discipline is created from the step", async () => {
	setViewport("phone");
	const { fetchMock } = openWizard();
	await describeTower("1", "01");
	await toStepOnPhone("Disciplinas");
	await screen.findByText("Hidráulica");
	await createDiscipline("Gesso", "Só onde for ligada");
	expect(row("Gesso").getByText("Só onde for ligada")).toBeInTheDocument();
	expect(writes(fetchMock)).toEqual([]);
});
