import type { CreateStructure } from "@bluprint/shared";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { draftOf } from "@/features/structure/StructureWizard/draft/wizardDraftFixtures";
import type { WizardDraft } from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import {
	baseCatalog,
	catalogApi,
	catalogDiscipline,
} from "@/test/structureApi/disciplines";
import {
	createButton,
	OBRA,
	open,
	seedDraft,
	toStepOnPhone,
	typeInto,
	user,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

const VIEWPORTS = ["phone", "desktop"] as const;
type Viewport = (typeof VIEWPORTS)[number];

const PISCINA = catalogDiscipline("Piscina", { appliesEverywhere: false });
const CATALOG = [...baseCatalog(), PISCINA];

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
	window.history.replaceState(null, "", "/");
});

function twoTowers(): WizardDraft {
	const range = { first: "2", last: "3", finals: "01, 02" };
	return {
		...draftOf(range, { ...range, hall: false }),
		projectAreas: [{ key: "garage", name: "Garagem", typology: null }],
		towerAreas: [
			{ key: "party", name: "Salão de festas", typology: null, towers: "all" },
		],
	};
}

function openWizard(api = wizardApi()) {
	open(
		combine(
			catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
			api.handler,
		),
	);
	return api;
}

async function atPreview(viewport: Viewport) {
	setViewport(viewport);
	seedDraft(twoTowers);
	const api = openWizard();
	if (viewport === "phone") await toStepOnPhone("Prévia");
	await screen.findByRole("list", { name: "Fachada da Torre A" });
	return api;
}

const facade = (tower: string) =>
	within(screen.getByRole("list", { name: `Fachada da ${tower}` }));

const cellOf = (tower: string, name: string) =>
	facade(tower).getByRole("button", { name: new RegExp(`^${name},`) });

const garage = () =>
	within(screen.getByRole("list", { name: "Áreas comuns da obra" })).getByRole(
		"button",
		{ name: /^Garagem,/ },
	);

const markedCells = () =>
	screen.queryAllByRole("button", { name: /, marcado$/ });

const startMarking = () =>
	user.click(screen.getByRole("button", { name: "Marcar locais" }));

async function mark(...cells: HTMLElement[]) {
	for (const cell of cells) await user.click(cell);
}

const batch = () =>
	within(screen.getByRole("dialog", { name: "Disciplinas em lote" }));

const batchGone = () =>
	waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Disciplinas em lote" }),
		).not.toBeInTheDocument(),
	);

async function openBatch() {
	await user.click(screen.getByRole("button", { name: "Disciplinas" }));
	await screen.findByRole("dialog", { name: "Disciplinas em lote" });
}

async function applyPiscina() {
	await openBatch();
	await user.click(batch().getByRole("checkbox", { name: "Piscina" }));
	await user.click(batch().getByRole("button", { name: /^Aplicar/ }));
	await batchGone();
}

function noCheckShown() {
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	expect(
		screen.queryByRole("complementary", { name: "Conferência" }),
	).not.toBeInTheDocument();
}

function piscinaReceivers(body: CreateStructure | undefined) {
	const locations = body?.locations ?? [];
	const nameOf = (id: string | null) =>
		locations.find((location) => location.id === id)?.name ?? null;
	return locations
		.filter((location) =>
			location.disciplines?.some(
				({ disciplineId }) => disciplineId === PISCINA.id,
			),
		)
		.map((location) => ({
			name: location.name,
			parent: nameOf(location.parentId),
			disciplines: location.disciplines,
		}));
}

test.each(VIEWPORTS)(
	"on the %s, a tap opens the check while idle and marks or unmarks once Marcar locais is pressed",
	async (viewport) => {
		await atPreview(viewport);
		expect(screen.getByText("Toque para conferir.")).toBeInTheDocument();

		await user.click(cellOf("Torre A", "201"));
		await user.click(
			screen.getByRole("button", { name: "Fechar a conferência" }),
		);
		await waitFor(noCheckShown);

		await startMarking();
		expect(screen.getByText("Toque para marcar.")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Disciplinas" }),
		).not.toBeInTheDocument();

		await mark(cellOf("Torre A", "201"), cellOf("Torre A", "202"), garage());
		expect(screen.getByText("3 marcados")).toBeInTheDocument();
		expect(
			markedCells().map((cell) => cell.getAttribute("aria-label")),
		).toEqual([
			"201, Tipologia A, marcado",
			"202, Tipologia A, marcado",
			"Garagem, sem tipologia, marcado",
		]);
		noCheckShown();

		await user.click(cellOf("Torre A", "202"));
		expect(screen.getByText("2 marcados")).toBeInTheDocument();
		expect(cellOf("Torre A", "202")).toHaveAccessibleName("202, Tipologia A");
		await user.click(cellOf("Torre A", "202"));
		expect(screen.getByText("3 marcados")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Disciplinas" }),
		).toBeInTheDocument();
	},
);

test("Marcar locais hands focus to Cancelar, and Cancelar clears the marks, hands focus back and lets a tap open the check again", async () => {
	await atPreview("desktop");
	await startMarking();
	expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
	await mark(cellOf("Torre A", "201"), cellOf("Torre B", "301"));
	expect(screen.getByText("2 marcados")).toBeInTheDocument();

	await user.click(screen.getByRole("button", { name: "Cancelar" }));

	expect(screen.getByRole("button", { name: "Marcar locais" })).toHaveFocus();
	expect(screen.getByText("Toque para conferir.")).toBeInTheDocument();
	expect(markedCells()).toEqual([]);
	expect(
		screen.queryByRole("button", { name: "Disciplinas" }),
	).not.toBeInTheDocument();
	await user.click(cellOf("Torre A", "201"));
	expect(
		await screen.findByRole("complementary", { name: "Conferência" }),
	).toBeInTheDocument();
});

test("the batch opens on the three marked, cancelling keeps them and applying adds the adjustment and clears them", async () => {
	await atPreview("desktop");
	await startMarking();
	await mark(
		cellOf("Torre A", "201"),
		cellOf("Torre A", "202"),
		cellOf("Torre A", "301"),
	);

	await openBatch();
	expect(batch().getByRole("radio", { name: "Marcados (3)" })).toBeChecked();
	expect(
		batch().getByText("Os 3 locais marcados na prévia."),
	).toBeInTheDocument();
	await user.click(batch().getByRole("button", { name: "Cancelar" }));
	await batchGone();
	expect(screen.getByText("3 marcados")).toBeInTheDocument();
	expect(markedCells()).toHaveLength(3);

	await applyPiscina();

	expect(screen.getByText("201, 202 e 301 · 3 locais")).toBeInTheDocument();
	expect(screen.getByText("Toque para marcar.")).toBeInTheDocument();
	expect(markedCells()).toEqual([]);
});

test("Piscina turned on for the marked Garagem and Salão de festas reaches only those two", async () => {
	const api = await atPreview("desktop");
	await startMarking();
	await mark(garage(), cellOf("Torre A", "Salão de festas"));

	await applyPiscina();

	expect(
		screen.getByText("Garagem e Salão de festas · 2 locais"),
	).toBeInTheDocument();
	expect(screen.getByText("Liga Piscina.")).toBeInTheDocument();
	await user.click(await createButton());
	await waitFor(() => expect(api.sent).toHaveLength(1));
	const on = [{ disciplineId: PISCINA.id, applies: true }];
	expect(piscinaReceivers(api.sent[0])).toEqual([
		{ name: "Salão de festas", parent: "Torre A", disciplines: on },
		{ name: "Garagem", parent: null, disciplines: on },
	]);
});

test("on the phone, the marks stay after leaving the Prévia step and coming back", async () => {
	await atPreview("phone");
	await startMarking();
	await mark(cellOf("Torre A", "201"), garage());

	await user.click(screen.getByRole("button", { name: "Voltar" }));
	await screen.findByRole("heading", { level: 2, name: "Disciplinas" });
	await toStepOnPhone("Prévia");

	expect(await screen.findByText("2 marcados")).toBeInTheDocument();
	expect(markedCells().map((cell) => cell.getAttribute("aria-label"))).toEqual([
		"201, Tipologia A, marcado",
		"Garagem, sem tipologia, marcado",
	]);
});

test("a mark on a tower whose range is left incomplete leaves the count and does not come back with the tower", async () => {
	await atPreview("desktop");
	await startMarking();
	await mark(
		cellOf("Torre A", "201"),
		cellOf("Torre A", "202"),
		cellOf("Torre B", "201"),
	);
	expect(screen.getByText("3 marcados")).toBeInTheDocument();

	await typeInto("Finais", "", 1);

	expect(screen.getByText("2 marcados")).toBeInTheDocument();
	expect(
		screen.queryByRole("list", { name: "Fachada da Torre B" }),
	).not.toBeInTheDocument();
	expect(
		screen.getByText("Complete as faixas desta torre para ver os andares."),
	).toBeInTheDocument();

	await typeInto("Finais", "01, 02", 1);

	expect(cellOf("Torre B", "201")).toHaveAccessibleName("201, sem tipologia");
	expect(screen.getByText("2 marcados")).toBeInTheDocument();
	await openBatch();
	expect(batch().getByRole("radio", { name: "Marcados (2)" })).toBeChecked();
});

test("a reload clears the marks and keeps the adjustment already applied", async () => {
	const api = await atPreview("desktop");
	await startMarking();
	await mark(garage(), cellOf("Torre A", "Salão de festas"));
	await applyPiscina();
	await mark(cellOf("Torre A", "201"));
	expect(screen.getByText("1 marcado")).toBeInTheDocument();

	cleanup();
	openWizard(api);

	expect(
		await screen.findByText("Garagem e Salão de festas · 2 locais"),
	).toBeInTheDocument();
	expect(screen.getByText("Toque para conferir.")).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Marcar locais" }),
	).toBeInTheDocument();
	expect(markedCells()).toEqual([]);
});
