import type { CreateStructure } from "@bluprint/shared";
import type { AnyRouter } from "@tanstack/react-router";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, expect, test, vi } from "vitest";
import { withTowerCount } from "@/features/structure/StructureWizard/draft/wizardDraftEdits";
import { draftOf } from "@/features/structure/StructureWizard/draft/wizardDraftFixtures";
import type { WizardDraft } from "@/features/structure/StructureWizard/draft/wizardDraftFormat";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { emptyStructure } from "@/test/structureApi/builders";
import { combine } from "@/test/structureApi/combine";
import { catalogApi, catalogDiscipline } from "@/test/structureApi/disciplines";
import {
	createButton,
	OBRA,
	open,
	seedDraft,
	toStepOnPhone,
	user,
	WIZARD_PATH,
	wizardApi,
} from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

const VIEWPORTS = ["phone", "desktop"] as const;
type Viewport = (typeof VIEWPORTS)[number];

const ELETRICA = catalogDiscipline("Elétrica", { type: "base" });
const CATALOG = [
	catalogDiscipline("Geral", { type: "general" }),
	catalogDiscipline("Hidráulica", { type: "base" }),
	ELETRICA,
	catalogDiscipline("Pintura"),
];

const A_201 = "tower:tower-0:floor:2:unit:1";
const GONE = "tower:tower-0:floor:9:unit:1";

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

const seeded = (change = (draft: WizardDraft) => draft) =>
	seedDraft(() => change(twoTowers()));

const withCatalog = (api: ReturnType<typeof wizardApi>) =>
	combine(
		catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
		api.handler,
	);

function openWizard(path = WIZARD_PATH, api = wizardApi()) {
	return { ...api, ...open(withCatalog(api), path) };
}

async function toPreview(viewport: Viewport) {
	if (viewport === "phone") await toStepOnPhone("Prévia");
}

async function atPreview(
	viewport: Viewport,
	change?: (draft: WizardDraft) => WizardDraft,
	api?: ReturnType<typeof wizardApi>,
) {
	setViewport(viewport);
	const key = seeded(change);
	const opened = openWizard(WIZARD_PATH, api);
	await toPreview(viewport);
	return { ...opened, key };
}

const cell = (name: string) => screen.findByRole("button", { name });

const checkPanel = () =>
	screen.queryByRole("dialog") ??
	screen.getByRole("complementary", { name: "Conferência" });

function noCheckShown() {
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	expect(
		screen.queryByRole("complementary", { name: "Conferência" }),
	).not.toBeInTheDocument();
}

function rowsOf(panel: HTMLElement) {
	return Object.fromEntries(
		within(panel)
			.getAllByRole("term")
			.map((term) => {
				const value = term.parentElement?.querySelector("dd");
				const items = value ? within(value).queryAllByRole("listitem") : [];
				return [
					term.textContent,
					items.length > 0
						? items.map((item) => item.textContent)
						: value?.textContent,
				];
			}),
	);
}

const rendered = (router: AnyRouter) =>
	waitFor(() => expect(router.state.status).toBe("idle"));

function fakeWindowScroll(top: number) {
	const at = { left: 0, top };
	vi.spyOn(window, "scrollX", "get").mockImplementation(() => at.left);
	vi.spyOn(window, "scrollY", "get").mockImplementation(() => at.top);
	vi.spyOn(window, "scrollTo").mockImplementation(
		(options?: ScrollToOptions | number, y?: number) => {
			if (typeof options === "number") {
				at.left = options;
				at.top = y ?? at.top;
			} else {
				at.left = options?.left ?? at.left;
				at.top = options?.top ?? at.top;
			}
		},
	);
	return () => at.top;
}

const closePanel = () =>
	user.click(
		within(checkPanel()).getByRole("button", { name: "Fechar a conferência" }),
	);

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	toast.dismiss();
	window.history.replaceState(null, "", "/");
});

test.each(VIEWPORTS)(
	"on the %s, opens the check of a unit with its path, typology, rooms, disciplines and reservation, sending and changing nothing",
	async (viewport) => {
		const { fetchMock, router, key } = await atPreview(viewport);
		const draft = localStorage.getItem(key);

		await user.click(await cell("201, Tipologia A"));

		const panel = checkPanel();
		expect(
			within(panel).getByRole("heading", { name: "201" }),
		).toBeInTheDocument();
		expect(
			within(panel).getByText("Unidade · só leitura, nada aqui é salvo"),
		).toBeInTheDocument();
		expect(rowsOf(panel)).toEqual({
			Caminho: "Torre A › 2º andar › 201",
			Tipologia: "Tipologia A",
			Cômodos: ["Sala", "Cozinha", "Quarto"],
			Disciplinas: "Hidráulica, Elétrica e Pintura. Geral vale sempre.",
			Reserva: "Usa 1 da reserva.",
		});
		expect(router.state.location.search).toMatchObject({ check: A_201 });
		expect(localStorage.getItem(key)).toBe(draft);
		expect(
			fetchMock.mock.calls.filter(
				([, init]) => (init?.method ?? "GET") !== "GET",
			),
		).toEqual([]);
	},
);

test.each(VIEWPORTS)(
	"on the %s, shows a floor Hall as a common area with the common-area reservation text",
	async (viewport) => {
		await atPreview(viewport);
		const facade = await screen.findByRole("list", {
			name: "Fachada da Torre A",
		});

		await user.click(
			nth(
				within(facade).getAllByRole("button", { name: "Hall, Hall padrão" }),
				0,
			),
		);

		const panel = checkPanel();
		expect(
			within(panel).getByText("Área comum · só leitura, nada aqui é salvo"),
		).toBeInTheDocument();
		expect(rowsOf(panel)).toEqual({
			Caminho: "Torre A › 3º andar › Hall",
			Tipologia: "Hall padrão",
			Cômodos: ["Circulação"],
			Disciplinas: "Hidráulica, Elétrica e Pintura. Geral vale sempre.",
			Reserva:
				"Usa 1 da reserva. É área comum: não tem número de apartamento nem status de venda.",
		});
	},
);

test.each(VIEWPORTS)(
	"on the %s, shows a unit no rule reaches without typology and without rooms",
	async (viewport) => {
		await atPreview(viewport);
		const facade = await screen.findByRole("list", {
			name: "Fachada da Torre B",
		});

		await user.click(
			within(facade).getByRole("button", { name: "201, sem tipologia" }),
		);

		expect(rowsOf(checkPanel())).toMatchObject({
			Caminho: "Torre B › 2º andar › 201",
			Tipologia: "Sem tipologia.",
			Cômodos: "Sem cômodo.",
		});
	},
);

test.each(
	VIEWPORTS.flatMap((viewport) => [
		[
			viewport,
			"Salão de festas, sem tipologia",
			"Fachada da Torre B",
			"Torre B › Salão de festas",
		],
		[
			viewport,
			"Garagem, sem tipologia",
			"Áreas comuns da obra",
			"Da obra › Garagem",
		],
	]),
)(
	"on the %s, opens %s from its Da torre or Da obra row with its path",
	async (viewport, name, row, path) => {
		await atPreview(viewport);

		await user.click(
			within(await screen.findByRole("list", { name: row })).getByRole(
				"button",
				{ name },
			),
		);

		expect(rowsOf(checkPanel())).toMatchObject({ Caminho: path });
	},
);

test.each(VIEWPORTS)(
	"on the %s, leaves the tower out of the path when the project has a single tower",
	async (viewport) => {
		await atPreview(viewport, (draft) => withTowerCount(draft, 1));

		await user.click(await cell("201, Tipologia A"));

		expect(rowsOf(checkPanel())).toMatchObject({
			Caminho: "2º andar › 201",
		});
	},
);

test.each(VIEWPORTS)(
	"on the %s, shows the disciplines of an adjustment on 201, the same the request carries",
	async (viewport) => {
		const { sent } = await atPreview(viewport, (draft) => ({
			...draft,
			adjustments: [
				{
					key: "adjustment-1",
					target: { kind: "marked" },
					addresses: [A_201],
					on: [],
					off: [ELETRICA.id],
				},
			],
		}));

		await user.click(await cell("201, Tipologia A"));
		expect(rowsOf(checkPanel())).toMatchObject({
			Disciplinas: "Hidráulica e Pintura. Geral vale sempre.",
		});
		await closePanel();
		await user.click(await createButton());

		await waitFor(() => expect(sent).toHaveLength(1));
		const request: CreateStructure | undefined = sent[0];
		const units201 = request?.locations.filter(
			({ type, name }) => type === "unit" && name === "201",
		);
		expect(units201?.map(({ disciplines }) => disciplines)).toEqual([
			[{ disciplineId: ELETRICA.id, applies: false }],
			undefined,
		]);
	},
);

test.each(VIEWPORTS)(
	"on the %s, disables the cells while the structure is being created",
	async (viewport) => {
		await atPreview(
			viewport,
			undefined,
			wizardApi({ create: () => new Promise(() => {}) }),
		);

		await user.click(await createButton());
		await screen.findByRole("button", { name: "Criando estrutura…" });

		expect(
			screen.getByRole("button", { name: "201, Tipologia A" }),
		).toBeDisabled();
		expect(
			screen.getByRole("button", { name: "Garagem, sem tipologia" }),
		).toBeDisabled();
	},
);

test("names each cell as a button with the location and its typology", async () => {
	await atPreview("desktop");

	const facade = await screen.findByRole("list", {
		name: "Fachada da Torre A",
	});

	const names = [
		"301, Tipologia A",
		"302, Tipologia A",
		"Hall, Hall padrão",
		"201, Tipologia A",
		"202, Tipologia A",
		"Hall, Hall padrão",
		"Hall de entrada, sem tipologia",
		"Salão de festas, sem tipologia",
	];
	expect(within(facade).getAllByRole("button")).toEqual(
		names.map((name, at) =>
			name === "Hall, Hall padrão"
				? within(facade).getAllByRole("button", { name })[at < 3 ? 0 : 1]
				: within(facade).getByRole("button", { name }),
		),
	);
	expect(screen.getByText("Toque para conferir.")).toBeInTheDocument();
});

const closers = [
	[
		"the Prévia link",
		() =>
			user.click(within(checkPanel()).getByRole("link", { name: "Prévia" })),
	],
	["the close button", () => closePanel()],
	[
		"the device's back",
		(router: AnyRouter) => act(() => router.history.back()),
	],
] as const;

test.each(
	VIEWPORTS.flatMap((viewport) =>
		closers.map(([label, close]) => [viewport, label, close] as const),
	),
)(
	"on the %s, returns to the preview at the scroll it was opened at, with focus on the cell and without the discard question, through %s",
	async (viewport, _, close) => {
		setViewport(viewport);
		seeded();
		stubApi(signedIn, { api: withCatalog(wizardApi()) });
		const { router } = renderAt("/projects", { browserHistory: true });
		await act(() =>
			router.navigate({
				to: "/projects/$projectId/structure/new",
				params: { projectId: OBRA.id },
			}),
		);
		await toPreview(viewport);
		await rendered(router);
		const scrolled = fakeWindowScroll(640);
		const entries = router.history.length;

		await user.click(await cell("201, Tipologia A"));
		expect(router.history.length).toBe(entries + 1);
		checkPanel();
		window.scrollTo({ top: 900 });
		await close(router);

		await waitFor(() =>
			expect(router.state.location.search).not.toHaveProperty("check"),
		);
		expect(router.state.location.pathname).toBe(WIZARD_PATH);
		noCheckShown();
		expect(
			screen.queryByText("Descartar o que você montou?"),
		).not.toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
		expect(scrolled()).toBe(640);
		expect(router.history.length).toBe(entries + 1);
	},
);

test.each(VIEWPORTS)(
	"on the %s, reopens the same check on the same step after a reload",
	async (viewport) => {
		const { router } = await atPreview(viewport);
		await user.click(await cell("201, Tipologia A"));
		const address = router.state.location.href;
		cleanup();

		openWizard(address);

		const panel = await waitFor(checkPanel);
		expect(
			within(panel).getByRole("heading", { name: "201" }),
		).toBeInTheDocument();
		if (viewport === "phone") {
			expect(screen.getByText("Passo 5 de 5")).toBeInTheDocument();
		}
		await closePanel();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
	},
);

function openAtGoneCheck(viewport: Viewport) {
	setViewport(viewport);
	seeded();
	const step = viewport === "phone" ? "step=5&" : "";
	openWizard(`${WIZARD_PATH}?${step}check=${GONE}`);
}

test.each(VIEWPORTS)(
	"on the %s, ignores a check of a location the draft no longer has",
	async (viewport) => {
		openAtGoneCheck(viewport);

		expect(await cell("201, Tipologia A")).toBeInTheDocument();
		noCheckShown();
	},
);

test.each(VIEWPORTS)(
	"on the %s, returns focus to the cell after a check opened over an ignored one in the address",
	async (viewport) => {
		openAtGoneCheck(viewport);

		await user.click(await cell("201, Tipologia A"));
		await closePanel();

		await waitFor(noCheckShown);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
	},
);

test("on the phone, ignores a check in the address while another step is open and drops it from the address", async () => {
	setViewport("phone");
	seeded();

	const { router } = openWizard(`${WIZARD_PATH}?step=2&check=${A_201}`);

	expect(
		await screen.findByRole("heading", { level: 2, name: "Áreas comuns" }),
	).toBeInTheDocument();
	await waitFor(() =>
		expect(router.state.location.search).toEqual({ step: 2 }),
	);
	expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
