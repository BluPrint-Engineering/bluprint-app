import type { CreateStructure } from "@bluprint/shared";
import type { AnyRouter } from "@tanstack/react-router";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { structureDraftKey } from "@/features/structure";
import type { WizardDraft } from "@/features/structure/StructureWizard/wizardDraft";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	catalogApi,
	catalogDiscipline,
	combine,
	emptyStructure,
} from "@/test/structureApi";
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

const CATALOG = [
	catalogDiscipline("Geral", { type: "general" }),
	catalogDiscipline("Hidráulica", { type: "base" }),
	catalogDiscipline("Elétrica", { type: "base" }),
	catalogDiscipline("Pintura"),
];

function idOf(name: string) {
	const found = CATALOG.find((discipline) => discipline.name === name);
	if (!found) throw new Error(`no discipline ${name}`);
	return found.id;
}

const TWO_TOWERS: WizardDraft = {
	towers: [
		{
			key: "tower-a",
			name: "Torre A",
			ranges: [
				{
					key: "range-a",
					first: "2",
					last: "3",
					finals: "01, 02",
					noUnits: false,
				},
			],
			ground: true,
			hall: true,
			entranceTypology: null,
			hallTypology: "type-hall",
		},
		{
			key: "tower-b",
			name: "Torre B",
			ranges: [
				{
					key: "range-b",
					first: "2",
					last: "3",
					finals: "01, 02",
					noUnits: false,
				},
			],
			ground: true,
			hall: false,
			entranceTypology: null,
			hallTypology: null,
		},
	],
	numbering: "digits",
	projectAreas: [{ key: "garage", name: "Garagem", typology: null }],
	towerAreas: [{ key: "party", name: "Salão de festas", typology: null }],
	floorAreas: [],
	typologies: [
		{
			key: "type-a",
			name: "Tipologia A",
			rooms: ["Sala", "Cozinha", "Quarto"],
			locationType: "unit",
		},
		{
			key: "type-hall",
			name: "Hall padrão",
			rooms: ["Circulação"],
			locationType: "common_area",
		},
	],
	rules: [
		{
			key: "rule-a",
			towers: ["tower-a"],
			finals: "all",
			fromFloor: null,
			toFloor: null,
			typology: "type-a",
		},
	],
	disciplines: [],
	adjustments: [],
};

const A_201 = "tower:tower-a:floor:2:unit:1";
const DISCARD_QUESTION = "Descartar o que você montou?";

function seeded(draft: WizardDraft = TWO_TOWERS) {
	seedDraft(() => structuredClone(draft));
}

function openWizard(path = WIZARD_PATH) {
	const api = wizardApi();
	const handler = combine(
		catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
		api.handler,
	);
	return { ...api, ...open(handler, path) };
}

const savedDraft = () =>
	localStorage.getItem(structureDraftKey(signedIn.user.id, OBRA.id));

const cell = (name: string) => screen.findByRole("button", { name });

function checkPanel() {
	return (
		screen.queryByRole("dialog") ??
		screen.getByRole("complementary", { name: "Conferência" })
	);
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

function sentWrites(fetchMock: ReturnType<typeof open>["fetchMock"]) {
	return fetchMock.mock.calls.filter(
		([, init]) => (init?.method ?? "GET") !== "GET",
	);
}

async function toPreview(viewport: "phone" | "desktop") {
	if (viewport === "phone") await toStepOnPhone("Prévia");
}

async function rendered(router: AnyRouter) {
	await waitFor(() => expect(router.state.status).toBe("idle"));
}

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

afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	toast.dismiss();
	window.history.replaceState(null, "", "/");
});

describe.each(["phone", "desktop"] as const)("on the %s", (viewport) => {
	test("opens the check of a unit with its path, typology, rooms, disciplines and reservation, sending and changing nothing", async () => {
		setViewport(viewport);
		seeded();
		const { fetchMock, router } = openWizard();
		await toPreview(viewport);
		const draft = savedDraft();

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
		expect(savedDraft()).toBe(draft);
		expect(sentWrites(fetchMock)).toEqual([]);
	});

	test("shows a floor Hall as a common area with the common-area reservation text", async () => {
		setViewport(viewport);
		seeded();
		openWizard();
		await toPreview(viewport);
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
	});

	test("shows a unit no rule reaches without typology and without rooms", async () => {
		setViewport(viewport);
		seeded();
		openWizard();
		await toPreview(viewport);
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
	});

	test.each([
		[
			"Salão de festas, sem tipologia",
			"Fachada da Torre B",
			"Torre B › Salão de festas",
		],
		["Garagem, sem tipologia", "Áreas comuns da obra", "Da obra › Garagem"],
	])(
		"opens %s from its Da torre or Da obra row with its path",
		async (name, row, path) => {
			setViewport(viewport);
			seeded();
			openWizard();
			await toPreview(viewport);

			await user.click(
				within(await screen.findByRole("list", { name: row })).getByRole(
					"button",
					{ name },
				),
			);

			expect(rowsOf(checkPanel())).toMatchObject({ Caminho: path });
		},
	);

	test("leaves the tower out of the path when the project has a single tower", async () => {
		setViewport(viewport);
		const [towerA] = TWO_TOWERS.towers;
		if (!towerA) throw new Error("missing tower");
		seeded({ ...TWO_TOWERS, towers: [towerA] });
		openWizard();
		await toPreview(viewport);

		await user.click(await cell("201, Tipologia A"));

		expect(rowsOf(checkPanel())).toMatchObject({
			Caminho: "2º andar › 201",
		});
	});

	test("shows the disciplines of an adjustment on 201, the same the request carries", async () => {
		setViewport(viewport);
		seeded({
			...TWO_TOWERS,
			adjustments: [
				{
					key: "adjustment-1",
					target: { kind: "marked" },
					addresses: [A_201],
					on: [],
					off: [idOf("Elétrica")],
				},
			],
		});
		const { sent } = openWizard();
		await toPreview(viewport);

		await user.click(await cell("201, Tipologia A"));
		expect(rowsOf(checkPanel())).toMatchObject({
			Disciplinas: "Hidráulica e Pintura. Geral vale sempre.",
		});
		await user.click(
			within(checkPanel()).getByRole("button", {
				name: "Fechar a conferência",
			}),
		);
		await user.click(await createButton());

		await waitFor(() => expect(sent).toHaveLength(1));
		const request: CreateStructure | undefined = sent[0];
		const units201 = request?.locations.filter(
			({ type, name }) => type === "unit" && name === "201",
		);
		expect(units201?.map(({ disciplines }) => disciplines)).toEqual([
			[{ disciplineId: idOf("Elétrica"), applies: false }],
			undefined,
		]);
	});

	test.each([
		[
			"the Prévia link",
			() => within(checkPanel()).getByRole("link", { name: "Prévia" }),
		],
		[
			"the close button",
			() =>
				within(checkPanel()).getByRole("button", {
					name: "Fechar a conferência",
				}),
		],
	])(
		"returns to the preview at the same scroll with focus on the cell through %s",
		async (_, control) => {
			setViewport(viewport);
			seeded();
			const { router } = openWizard();
			await toPreview(viewport);
			await rendered(router);
			const scrolled = fakeWindowScroll(640);
			const entries = router.history.length;

			await user.click(await cell("201, Tipologia A"));
			expect(router.history.length).toBe(entries + 1);
			await user.click(control());

			await waitFor(() =>
				expect(router.state.location.search).not.toHaveProperty("check"),
			);
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
			expect(
				screen.queryByRole("complementary", { name: "Conferência" }),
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

	test("returns to the preview at the same scroll with focus on the cell through the device's back, without the discard question", async () => {
		setViewport(viewport);
		seeded();
		stubApi(signedIn, { api: openWizardHandler() });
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
		await user.click(await cell("201, Tipologia A"));
		checkPanel();

		act(() => router.history.back());

		await waitFor(() =>
			expect(router.state.location.search).not.toHaveProperty("check"),
		);
		expect(router.state.location.pathname).toBe(WIZARD_PATH);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(screen.queryByText(DISCARD_QUESTION)).not.toBeInTheDocument();
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
		expect(scrolled()).toBe(640);
	});

	test("reopens the same check on the same step after a reload", async () => {
		setViewport(viewport);
		seeded();
		const { router } = openWizard();
		await toPreview(viewport);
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
		await user.click(
			within(panel).getByRole("button", { name: "Fechar a conferência" }),
		);
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "201, Tipologia A" }),
			).toHaveFocus(),
		);
	});

	test("ignores a check of a location the draft no longer has", async () => {
		setViewport(viewport);
		seeded();
		const step = viewport === "phone" ? "step=5&" : "";

		openWizard(`${WIZARD_PATH}?${step}check=tower:tower-a:floor:9:unit:1`);

		expect(await cell("201, Tipologia A")).toBeInTheDocument();
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("complementary", { name: "Conferência" }),
		).not.toBeInTheDocument();
	});

	test("disables the cells while the structure is being created", async () => {
		setViewport(viewport);
		seeded();
		const api = wizardApi({ create: () => new Promise(() => {}) });
		open(
			combine(
				catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
				api.handler,
			),
		);
		await toPreview(viewport);

		await user.click(await createButton());
		await screen.findByRole("button", { name: "Criando estrutura…" });

		expect(
			screen.getByRole("button", { name: "201, Tipologia A" }),
		).toBeDisabled();
		expect(
			screen.getByRole("button", { name: "Garagem, sem tipologia" }),
		).toBeDisabled();
	});
});

function openWizardHandler() {
	return combine(
		catalogApi(OBRA.id, emptyStructure, {}, { catalog: CATALOG }).handler,
		wizardApi().handler,
	);
}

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

test("names each cell as a button with the location and its typology", async () => {
	setViewport("desktop");
	seeded();
	openWizard();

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
