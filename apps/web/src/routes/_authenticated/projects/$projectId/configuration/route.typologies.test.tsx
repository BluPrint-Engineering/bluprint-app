import {
	PROJECT_DELIVERED,
	type ProjectAccessRole,
	type ProjectSummary,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import { project } from "@/test/projectsApi";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	CONFIG_PATH,
	card,
	chooseFromMenu,
	createButton,
	field,
	group,
	OBRA,
	openConfiguration,
	roomsUnder,
	row,
	rowsOf,
	SIX,
	tipologiaA,
	typologiesApi,
} from "@/test/typologiesSection";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

const LOCKED =
	"A obra foi entregue: as tipologias não podem mais ser alteradas.";

describe("Tipologias in two groups (C1)", () => {
	test("lists unit and common-area tipologias apart, each group with its total and in the order they were created", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		expect(
			card().getByText(
				"Cada unidade e cada área comum acompanha a sua tipologia. O que for mudado num local continua só nele.",
			),
		).toBeInTheDocument();
		expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
		expect(group("Áreas comuns").getByText("4 tipologias")).toBeInTheDocument();
		expect(rowsOf("Unidades")).toEqual([
			"Tipologia A",
			"Tipologia B",
			"Cobertura",
			"Duplex",
		]);
		expect(rowsOf("Áreas comuns")).toEqual([
			"Hall padrão",
			"Corredor",
			"Hall social",
			"Garagem",
		]);
	});

	test("counts rooms and units or common areas, and marks only the unused ones Sem uso", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		expect(
			group("Unidades").getByText("7 cômodos · 44 unidades"),
		).toBeInTheDocument();
		expect(
			group("Unidades").getByText("1 cômodo · 1 unidade"),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByText("3 cômodos · 16 áreas comuns"),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByText("1 cômodo · 1 área comum"),
		).toBeInTheDocument();
		expect(card().getAllByText("Sem uso")).toHaveLength(2);
		expect(within(row("Cobertura")).getByText("Sem uso")).toBeInTheDocument();
		expect(within(row("Corredor")).getByText("Sem uso")).toBeInTheDocument();
		expect(
			within(row("Corredor")).queryByText(/áreas comuns/),
		).not.toBeInTheDocument();
	});

	test("shows both groups empty and both ways to create on a project without tipologias (C8)", async () => {
		const { handler } = typologiesApi({ typologies: [] });
		stubApi(signedIn, { api: handler });
		renderAt(CONFIG_PATH);

		expect(
			await screen.findByText(
				"Nenhuma tipologia. Elas nascem no assistente, junto com a estrutura, ou aqui.",
			),
		).toBeInTheDocument();
		expect(group("Unidades").getByText("0 tipologias")).toBeInTheDocument();
		expect(group("Áreas comuns").getByText("0 tipologias")).toBeInTheDocument();
		expect(
			group("Unidades").getByText("Nenhuma tipologia de unidade."),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByText("Nenhuma tipologia de área comum."),
		).toBeInTheDocument();
		expect(
			group("Unidades").getByRole("button", { name: "Nova tipologia" }),
		).toBeInTheDocument();
		expect(
			group("Áreas comuns").getByRole("button", {
				name: "Nova tipologia de área comum",
			}),
		).toBeInTheDocument();
		expect(
			card().queryByRole("textbox", { name: "Buscar tipologia" }),
		).not.toBeInTheDocument();
	});

	test("says 1 tipologia in a group of one", async () => {
		const { handler } = typologiesApi({ typologies: [tipologiaA] });
		await openConfiguration(handler);

		expect(group("Unidades").getByText("1 tipologia")).toBeInTheDocument();
		expect(group("Áreas comuns").getByText("0 tipologias")).toBeInTheDocument();
	});

	test("offers Editar cômodos, Renomear and Excluir, disabled while the tipologia is in use", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Tipologia A" }),
		);

		expect(
			(await screen.findAllByRole("menuitem")).map((item) => item.textContent),
		).toEqual(["Editar cômodos", "Copiar", "Renomear", "Excluir (só sem uso)"]);
		expect(
			screen.getByRole("menuitem", { name: "Excluir (só sem uso)" }),
		).toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("{Escape}");

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Hall padrão" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Excluir (só sem uso)" }),
		).toHaveAttribute("aria-disabled", "true");
		await userEvent.keyboard("{Escape}");

		await userEvent.click(
			screen.getByRole("button", { name: "Ações da Corredor" }),
		);
		expect(
			await screen.findByRole("menuitem", { name: "Excluir tipologia" }),
		).not.toHaveAttribute("aria-disabled");
	});

	test.each<ProjectAccessRole>(["admin", "manager", "assistant"])(
		"gives the %s the same menus and buttons",
		async (role) => {
			const { handler } = typologiesApi({ summary: { ...OBRA, role } });
			await openConfiguration(handler);

			expect(
				card()
					.getAllByRole("button", { name: /^Ações da / })
					.map((button) => button.getAttribute("aria-label")),
			).toEqual([
				"Ações da Tipologia A",
				"Ações da Tipologia B",
				"Ações da Cobertura",
				"Ações da Duplex",
				"Ações da Hall padrão",
				"Ações da Corredor",
				"Ações da Hall social",
				"Ações da Garagem",
			]);
			expect(createButton("Nova tipologia")).toBeInTheDocument();
			expect(createButton("Nova tipologia de área comum")).toBeInTheDocument();
			await chooseFromMenu("Tipologia B", "Editar cômodos");
			expect(field()).toBeInTheDocument();
		},
	);

	test("lists Tipologias in the side navigation", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		const nav = screen.getByRole("navigation", {
			name: "Seções da configuração",
		});

		expect(
			within(nav)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["Dados da obra", "Status da obra", "Estrutura", "Tipologias"]);
	});

	test("keeps the frame while the tipologias load and offers another try when they fail", async () => {
		let failing = true;
		const { handler } = typologiesApi();
		stubApi(signedIn, {
			api: (url, init) =>
				failing && url.pathname === `/api/projects/${OBRA.id}/typologies`
					? problem(500, "INTERNAL_ERROR")
					: handler(url, init),
		});
		renderAt(CONFIG_PATH);
		const retry = await screen.findByRole("button", {
			name: "Tentar de novo",
		});

		failing = false;
		await userEvent.click(retry);

		expect(await screen.findByText("Tipologia A")).toBeInTheDocument();
	});
});

describe("opening a tipologia's rooms (C2)", () => {
	test("opens the rooms one per row on a tap, and keeps two rows open together", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(row("Tipologia B"));
		await userEvent.click(row("Hall padrão"));

		const openRows = card().getAllByRole("button", { expanded: true });
		expect(
			openRows.map((button) => button.firstElementChild?.textContent),
		).toEqual(["Tipologia B", "Hall padrão"]);
		expect(roomsUnder("Tipologia B")).toEqual(["Sala", "Quarto", "Banheiro"]);
		expect(roomsUnder("Hall padrão")).toEqual([
			"Circulação",
			"Escada",
			"Elevadores",
		]);
		expect(screen.queryByRole("button", { name: /^Tirar / })).toBeNull();
	});

	test("says Sem cômodo for a tipologia without rooms, and closes on a second tap", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);

		await userEvent.click(row("Cobertura"));
		expect(card().getByText("Sem cômodo.")).toBeInTheDocument();

		await userEvent.click(
			card().getByRole("button", { name: /^Cobertura/, expanded: true }),
		);
		expect(card().queryByText("Sem cômodo.")).not.toBeInTheDocument();
	});
});

describe("searching Tipologias (C5)", () => {
	test("offers the search with more than 6 tipologias and not with 6", async () => {
		const eight = typologiesApi();
		await openConfiguration(eight.handler);
		expect(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
		).toHaveAttribute("placeholder", "Buscar tipologia");
	});

	test("hides the search with 6 tipologias", async () => {
		const six = typologiesApi({ typologies: SIX });
		await openConfiguration(six.handler);

		expect(
			card().queryByRole("textbox", { name: "Buscar tipologia" }),
		).not.toBeInTheDocument();
	});

	test.each(["hall", "HALL", "háll"])(
		"finds the two halls by %s, keeps the totals and hides the ways to create",
		async (typed) => {
			const { handler } = typologiesApi();
			await openConfiguration(handler);

			await userEvent.type(
				card().getByRole("textbox", { name: "Buscar tipologia" }),
				typed,
			);

			expect(rowsOf("Áreas comuns")).toEqual(["Hall padrão", "Hall social"]);
			expect(
				group("Unidades").getByText("Nenhuma tipologia com esse nome."),
			).toBeInTheDocument();
			expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
			expect(
				group("Áreas comuns").getByText("4 tipologias"),
			).toBeInTheDocument();
			expect(
				card().queryByRole("button", { name: "Nova tipologia" }),
			).not.toBeInTheDocument();
			expect(
				card().queryByRole("button", { name: "Nova tipologia de área comum" }),
			).not.toBeInTheDocument();
		},
	);

	test("brings everything back when the search is cleared", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		const search = card().getByRole("textbox", { name: "Buscar tipologia" });
		await userEvent.type(search, "dup");
		expect(card().queryByText("Tipologia A")).not.toBeInTheDocument();

		await userEvent.click(card().getByRole("button", { name: "Limpar busca" }));

		expect(search).toHaveValue("");
		expect(search).toHaveFocus();
		expect(card().getByText("Tipologia A")).toBeInTheDocument();
		expect(createButton("Nova tipologia")).toBeInTheDocument();
	});

	test("forgets the search when the list drops to 6 and comes back empty at 7", async () => {
		const { handler } = typologiesApi();
		await openConfiguration(handler);
		await userEvent.type(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
			"co",
		);
		await chooseFromMenu("Cobertura", "Excluir tipologia");
		await screen.findByText("Cobertura excluída.");
		await chooseFromMenu("Corredor", "Excluir tipologia");
		await waitFor(() =>
			expect(
				card().queryByRole("textbox", { name: "Buscar tipologia" }),
			).not.toBeInTheDocument(),
		);

		await userEvent.click(createButton("Nova tipologia"));
		const dialog = await screen.findByRole("dialog", {
			name: "Nova tipologia",
		});
		await userEvent.type(within(dialog).getByLabelText("Nome"), "Tipologia E");
		await userEvent.click(
			within(dialog).getByRole("button", { name: "Criar" }),
		);

		expect(
			await card().findByRole("textbox", { name: "Buscar tipologia" }),
		).toHaveValue("");
		expect(card().getByText("Tipologia A")).toBeInTheDocument();
		expect(card().getByText("Hall social")).toBeInTheDocument();
	});
});

describe("Tipologias of a delivered project (C9)", () => {
	const delivered: ProjectSummary = {
		...project(7, "manager", "delivered"),
		name: "Casa Moinhos",
	};

	test("reads, opens and searches them, with nothing to change and the lock line", async () => {
		const { handler } = typologiesApi({ summary: delivered });
		await openConfiguration(handler);

		expect(group("Unidades").getByText("4 tipologias")).toBeInTheDocument();
		expect(
			group("Unidades").getByText("7 cômodos · 44 unidades"),
		).toBeInTheDocument();
		expect(card().getAllByText("Sem uso")).toHaveLength(2);
		expect(card().getByText(LOCKED)).toBeInTheDocument();
		expect(card().queryByRole("button", { name: /^Ações da / })).toBeNull();
		expect(
			card().queryByRole("button", { name: /^Nova tipologia/ }),
		).toBeNull();

		await userEvent.click(row("Tipologia B"));
		expect(card().getByText("Banheiro")).toBeInTheDocument();
		await userEvent.type(
			card().getByRole("textbox", { name: "Buscar tipologia" }),
			"hall",
		);
		expect(card().queryByText("Tipologia A")).not.toBeInTheDocument();
		expect(card().getByText("Hall social")).toBeInTheDocument();
	});

	test("turns read-only when a save finds the project delivered", async () => {
		let closed = false;
		const open = typologiesApi({
			answer: () => {
				closed = true;
				return problem(409, PROJECT_DELIVERED);
			},
		});
		const closedApi = typologiesApi({ summary: delivered });
		await openConfiguration((url, init) =>
			(closed ? closedApi.handler : open.handler)(url, init),
		);
		await chooseFromMenu("Tipologia A", "Editar cômodos");
		await userEvent.click(screen.getByRole("button", { name: "Tirar Sala" }));

		await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

		expect(await card().findByText(LOCKED)).toBeInTheDocument();
		expect(
			screen.queryByRole("combobox", { name: /^Novo cômodo da / }),
		).toBeNull();
		expect(card().queryByRole("button", { name: /^Ações da / })).toBeNull();
		expect(
			card().queryByRole("button", { name: /^Nova tipologia/ }),
		).toBeNull();
	});
});
