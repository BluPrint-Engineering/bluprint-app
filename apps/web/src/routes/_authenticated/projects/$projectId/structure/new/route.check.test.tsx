import type { CreateStructure } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
	A_201,
	cell,
	checkApi,
	checkPanel,
	idOf,
	openWizard,
	resetAfterCheck,
	rowsOf,
	savedDraft,
	seeded,
	sentWrites,
	TWO_TOWERS,
	toPreview,
	VIEWPORTS,
} from "@/test/locationCheck";
import { nth } from "@/test/nth";
import { createButton, open, user, wizardApi } from "@/test/structureWizard";
import { setViewport } from "@/test/viewport";

afterEach(resetAfterCheck);

test.each(VIEWPORTS)(
	"on the %s, opens the check of a unit with its path, typology, rooms, disciplines and reservation, sending and changing nothing",
	async (viewport) => {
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
	},
);

test.each(VIEWPORTS)(
	"on the %s, shows a floor Hall as a common area with the common-area reservation text",
	async (viewport) => {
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
	},
);

test.each(VIEWPORTS)(
	"on the %s, shows a unit no rule reaches without typology and without rooms",
	async (viewport) => {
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

test.each(VIEWPORTS)(
	"on the %s, leaves the tower out of the path when the project has a single tower",
	async (viewport) => {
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
	},
);

test.each(VIEWPORTS)(
	"on the %s, shows the disciplines of an adjustment on 201, the same the request carries",
	async (viewport) => {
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
	},
);

test.each(VIEWPORTS)(
	"on the %s, disables the cells while the structure is being created",
	async (viewport) => {
		setViewport(viewport);
		seeded();
		open(checkApi(wizardApi({ create: () => new Promise(() => {}) })).handler);
		await toPreview(viewport);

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
