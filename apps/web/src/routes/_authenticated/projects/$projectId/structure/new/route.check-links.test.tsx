import {
	act,
	fireEvent,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { draftOf } from "@/features/structure/StructureWizard/draft/wizardDraftFixtures";
import type { WizardDraft } from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogApi, catalogDiscipline } from "@/test/structureApi/disciplines";
import {
	OBRA,
	open,
	pathFor,
	rangeRegion,
	ruleGroup,
	scenario,
	seedDraft,
	toStepOnPhone,
	typeInto,
	user,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

const VIEWPORTS = ["phone", "desktop"] as const;
type Viewport = (typeof VIEWPORTS)[number];

const CATALOG = [
	catalogDiscipline("Geral", { type: "general" }),
	catalogDiscipline("Hidráulica", { type: "base" }),
	catalogDiscipline("Elétrica", { type: "base" }),
	catalogDiscipline("Pintura"),
];

function twoTowers(): WizardDraft {
	const range = { first: "2", last: "3", finals: "01, 02" };
	const draft = draftOf(
		{ ...range, hallTypology: "type-hall" },
		{ ...range, hall: false },
	);
	return {
		...draft,
		projectAreas: [{ key: "garage", name: "Garagem", typology: null }],
		towerAreas: [
			{ key: "party", name: "Salão de festas", typology: null, towers: "all" },
		],
		typologies: [
			{ ...nth(draft.typologies, 0), rooms: ["Sala", "Cozinha", "Quarto"] },
			{
				key: "type-hall",
				name: "Hall padrão",
				rooms: ["Circulação"],
				locationType: "common_area",
			},
		],
	};
}

function inConflict(draft: WizardDraft): WizardDraft {
	const rule = nth(draft.rules, 0);
	return { ...draft, rules: [rule, { ...rule, key: "rule-twin" }] };
}

const withCatalog = (api: ReturnType<typeof wizardApi>) =>
	combine(
		catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
		api.handler,
	);

async function atPreview(
	viewport: Viewport,
	change: (draft: WizardDraft) => WizardDraft = (draft) => draft,
) {
	setViewport(viewport);
	const key = seedDraft(() => change(twoTowers()));
	const path = viewport === "phone" ? `${WIZARD_PATH}?step=5` : WIZARD_PATH;
	const opened = open(withCatalog(wizardApi()), path);
	await screen.findByRole("list", { name: "Fachada da Torre A" });
	return { ...opened, key };
}

const checkPanel = () =>
	screen.queryByRole("dialog") ??
	screen.getByRole("complementary", { name: "Conferência" });

function noCheckShown() {
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	expect(
		screen.queryByRole("complementary", { name: "Conferência" }),
	).not.toBeInTheDocument();
}

async function openCheck(facade: string, name: string, at = 0) {
	const row = await screen.findByRole("list", { name: facade });
	await user.click(nth(within(row).getAllByRole("button", { name }), at));
	return waitFor(() => {
		const panel = checkPanel();
		expect(
			getComputedStyle(panel).pointerEvents,
			"the check takes taps",
		).not.toBe("none");
		return panel;
	});
}

function linksOf(panel: HTMLElement) {
	return Object.fromEntries(
		within(panel)
			.getAllByRole("term")
			.map((term) => {
				const row = term.parentElement;
				const links = row ? within(row).queryAllByRole("button") : [];
				return [term.textContent, links.map((link) => link.textContent)];
			}),
	);
}

const follow = (name: string, row = 0) =>
	user.click(nth(within(checkPanel()).getAllByRole("button", { name }), row));

function highlighted() {
	const focused = document.activeElement;
	expect(focused).toBeInstanceOf(HTMLElement);
	expect(focused).toHaveAttribute("data-highlight");
	return focused as HTMLElement;
}

const towerCard = (name: string) => (card: HTMLElement) =>
	expect(within(card).getByRole("textbox", { name: "Nome" })).toHaveValue(name);

const typologyCard = (name: string) => (card: HTMLElement) =>
	expect(
		within(card).getByRole("textbox", { name: "Nome da tipologia" }),
	).toHaveValue(name);

function rulesBlock(card: HTMLElement) {
	expect(within(card).getByText("Onde se aplica")).toBeInTheDocument();
	expect(within(card).getByRole("group", { name: "Regra 1" })).toBe(
		ruleGroup(1),
	);
	expect(
		within(card).queryByRole("textbox", { name: "Nome da tipologia" }),
	).not.toBeInTheDocument();
}

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.useRealTimers();
	toast.dismiss();
});

const passo = (viewport: Viewport, step: number) =>
	viewport === "phone" ? ` · passo ${step}` : "";

test.each(VIEWPORTS)(
	"on the %s, links each row of a unit to the step that owns it and leaves Reserva without a link",
	async (viewport) => {
		await atPreview(viewport);

		const panel = await openCheck("Fachada da Torre A", "201, Tipologia A");

		expect(linksOf(panel)).toEqual({
			Caminho: [`Mudar na faixa 1 da Torre A${passo(viewport, 1)}`],
			Tipologia: [`Mudar na regra 1${passo(viewport, 3)}`],
			Cômodos: [`Mudar na Tipologia A${passo(viewport, 3)}`],
			Disciplinas: [`Mudar em Disciplinas${passo(viewport, 4)}`],
			Reserva: [],
		});
	},
);

test.each(
	VIEWPORTS.flatMap((viewport) => [
		{
			viewport,
			facade: "Fachada da Torre A",
			cell: "Hall, Hall padrão",
			links: {
				Caminho: [`Mudar na Torre A${passo(viewport, 1)}`],
				Tipologia: [`Mudar na Torre A${passo(viewport, 1)}`],
				Cômodos: [`Mudar na tipologia Hall padrão${passo(viewport, 3)}`],
				Disciplinas: [`Mudar em Disciplinas${passo(viewport, 4)}`],
				Reserva: [],
			},
		},
		{
			viewport,
			facade: "Áreas comuns da obra",
			cell: "Garagem, sem tipologia",
			links: {
				Caminho: [`Mudar em Áreas comuns${passo(viewport, 2)}`],
				Tipologia: [`Mudar em Áreas comuns${passo(viewport, 2)}`],
				Cômodos: [],
				Disciplinas: [`Mudar em Disciplinas${passo(viewport, 4)}`],
				Reserva: [],
			},
		},
		{
			viewport,
			facade: "Fachada da Torre B",
			cell: "201, sem tipologia",
			links: {
				Caminho: [`Mudar na faixa 1 da Torre B${passo(viewport, 1)}`],
				Tipologia: [`Mudar em Onde se aplica${passo(viewport, 3)}`],
				Cômodos: [],
				Disciplinas: [`Mudar em Disciplinas${passo(viewport, 4)}`],
				Reserva: [],
			},
		},
	]),
)(
	"on the $viewport, links the rows of $cell in $facade",
	async ({ viewport, facade, cell, links }) => {
		await atPreview(viewport);

		expect(linksOf(await openCheck(facade, cell))).toEqual(links);
	},
);

const journeys = [
	{
		from: "201, Tipologia A",
		facade: "Fachada da Torre A",
		link: "Mudar na faixa 1 da Torre A",
		step: { number: 1, title: "Torres e andares" },
		target: (card: HTMLElement) => expect(card).toBe(rangeRegion(1, 0)),
	},
	{
		from: "Hall, Hall padrão",
		facade: "Fachada da Torre A",
		link: "Mudar na Torre A",
		row: 0,
		step: { number: 1, title: "Torres e andares" },
		target: towerCard("Torre A"),
	},
	{
		from: "Hall, Hall padrão",
		facade: "Fachada da Torre A",
		link: "Mudar na Torre A",
		row: 1,
		step: { number: 1, title: "Torres e andares" },
		target: towerCard("Torre A"),
	},
	{
		from: "Garagem, sem tipologia",
		facade: "Áreas comuns da obra",
		link: "Mudar em Áreas comuns",
		step: { number: 2, title: "Áreas comuns" },
		target: (card: HTMLElement) =>
			expect(within(card).getByText("Da obra")).toBeInTheDocument(),
	},
	{
		from: "201, Tipologia A",
		facade: "Fachada da Torre A",
		link: "Mudar na regra 1",
		step: { number: 3, title: "Tipologias" },
		target: (card: HTMLElement) => expect(card).toBe(ruleGroup(1)),
	},
	{
		from: "201, sem tipologia",
		facade: "Fachada da Torre B",
		link: "Mudar em Onde se aplica",
		step: { number: 3, title: "Tipologias" },
		target: rulesBlock,
	},
	{
		from: "201, Tipologia A",
		facade: "Fachada da Torre A",
		link: "Mudar na Tipologia A",
		step: { number: 3, title: "Tipologias" },
		target: typologyCard("Tipologia A"),
	},
	{
		from: "Hall, Hall padrão",
		facade: "Fachada da Torre A",
		link: "Mudar na tipologia Hall padrão",
		step: { number: 3, title: "Tipologias" },
		target: typologyCard("Hall padrão"),
	},
	{
		from: "201, Tipologia A",
		facade: "Fachada da Torre A",
		link: "Mudar em Disciplinas",
		step: { number: 4, title: "Disciplinas" },
		target: (card: HTMLElement) =>
			expect(within(card).getByText("Pintura")).toBeInTheDocument(),
	},
];

test.each(
	VIEWPORTS.flatMap((viewport) =>
		journeys.map((journey) => ({ viewport, ...journey })),
	),
)(
	"on the $viewport, $link from the check of $from closes it and focuses its target, highlighted, leaving the draft as it was",
	async ({ viewport, from, facade, link, row, step, target }) => {
		const { key } = await atPreview(viewport);
		const draft = localStorage.getItem(key);
		await openCheck(facade, from);

		await follow(`${link}${passo(viewport, step.number)}`, row);

		await waitFor(() => target(highlighted()));
		noCheckShown();
		if (viewport === "phone") {
			expect(screen.getByText(`Passo ${step.number} de 5`)).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: step.title }),
			).toBeInTheDocument();
		}
		expect(localStorage.getItem(key)).toBe(draft);
	},
);

test("on the desktop, a unit in a rule conflict links Tipologia to the rules block", async () => {
	await atPreview("desktop", inConflict);
	await openCheck("Fachada da Torre A", "201, regras em conflito");

	await follow("Mudar em Onde se aplica");

	await waitFor(() => rulesBlock(highlighted()));
});

test("on the phone, the device's back after a link returns to the preview without the check and without the discard question", async () => {
	setViewport("phone");
	seedDraft(twoTowers);
	stubApi(signedIn, { api: withCatalog(wizardApi()) });
	const { router } = renderAt("/projects", { browserHistory: true });
	await act(() =>
		router.navigate({
			to: "/projects/$projectId/structure/new",
			params: { projectId: OBRA.id },
		}),
	);
	await toStepOnPhone("Prévia");
	await openCheck("Fachada da Torre A", "201, Tipologia A");

	await follow("Mudar na regra 1 · passo 3");
	await waitFor(() => expect(highlighted()).toBe(ruleGroup(1)));
	await act(() => router.history.back());

	expect(await screen.findByText("Passo 5 de 5")).toBeInTheDocument();
	await waitFor(() =>
		expect(router.state.location.search).toEqual({ step: 5 }),
	);
	expect(router.state.location.pathname).toBe(WIZARD_PATH);
	noCheckShown();
	expect(
		screen.queryByText("Descartar o que você montou?"),
	).not.toBeInTheDocument();
});

test("on the desktop, the highlight stays for 1.5 s and then leaves the card, which keeps the focus", async () => {
	await atPreview("desktop");
	await openCheck("Fachada da Torre A", "201, Tipologia A");
	vi.useFakeTimers({
		toFake: [
			"setTimeout",
			"clearTimeout",
			"requestAnimationFrame",
			"cancelAnimationFrame",
		],
	});

	fireEvent.click(
		within(checkPanel()).getByRole("button", {
			name: "Mudar na faixa 1 da Torre A",
		}),
	);
	await act(() => vi.advanceTimersByTimeAsync(0));
	await act(() => vi.advanceTimersToNextFrame());
	const card = rangeRegion(1, 0);
	expect(card).toHaveFocus();
	expect(card).toHaveAttribute("data-highlight");

	await act(() => vi.advanceTimersByTimeAsync(1499));
	expect(card).toHaveAttribute("data-highlight");
	await act(() => vi.advanceTimersByTimeAsync(1));
	expect(card).not.toHaveAttribute("data-highlight");
	expect(card).toHaveFocus();
});

async function atAddedFloorsPreview(viewport: Viewport) {
	setViewport(viewport);
	const { handler, towerB } = scenario({ remaining: 12 });
	open(handler, pathFor(towerB.id));
	await typeInto("Último andar", "12");
	await typeInto("Finais", "01, 04");
	if (viewport === "phone") await toStepOnPhone("Prévia");
	await screen.findByRole("list", { name: "Fachada da Torre B" });
}

test.each(VIEWPORTS)(
	"on the %s, adding floors links a new unit to the four steps and leaves the rooms of an existing typology without a link",
	async (viewport) => {
		await atAddedFloorsPreview(viewport);

		const panel = await openCheck("Fachada da Torre B", "1101, Tipologia A");

		expect(linksOf(panel)).toEqual({
			Caminho: [`Mudar na faixa 1 da Torre B${passo(viewport, 1)}`],
			Tipologia: [`Mudar na regra 1${passo(viewport, 2)}`],
			Cômodos: [],
			Disciplinas: [`Mudar em Disciplinas${passo(viewport, 3)}`],
			Reserva: [],
		});
	},
);

test.each(
	VIEWPORTS.flatMap((viewport) => [
		{
			viewport,
			from: "1101, Tipologia A",
			link: "Mudar na regra 1",
			step: { number: 2, title: "Tipologias" },
			target: (card: HTMLElement) => expect(card).toBe(ruleGroup(1)),
		},
		{
			viewport,
			from: "Hall, sem tipologia",
			link: "Mudar na Torre B",
			step: { number: 1, title: "Novos andares" },
			target: (card: HTMLElement) =>
				expect(
					within(card).getByRole("heading", { name: "Andares novos" }),
				).toBeInTheDocument(),
		},
	]),
)(
	"on the $viewport, adding floors, $link from the check of $from focuses its target, highlighted",
	async ({ viewport, from, link, step, target }) => {
		await atAddedFloorsPreview(viewport);
		await openCheck("Fachada da Torre B", from);

		await follow(`${link}${passo(viewport, step.number)}`);

		await waitFor(() => target(highlighted()));
		noCheckShown();
		if (viewport === "phone") {
			expect(screen.getByText(`Passo ${step.number} de 4`)).toBeInTheDocument();
			expect(
				screen.getByRole("heading", { level: 2, name: step.title }),
			).toBeInTheDocument();
		}
	},
);
