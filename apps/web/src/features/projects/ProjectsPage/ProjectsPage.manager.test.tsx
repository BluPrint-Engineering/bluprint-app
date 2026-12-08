import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { projectsApi, type stubProjects } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	organization,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

const MANAGERS = [
	{ id: "u-carla", name: "Carla Mendes" },
	{ id: "u-diego", name: "Diego Almeida" },
	{ id: "u-vinicius", name: "Vinícius Araújo" },
];

function adminApi(total: number, filtered = total): ApiHandler {
	const all = projectsApi(total);
	const some = projectsApi(filtered);
	return (url) => {
		if (url.pathname === "/api/projects/managers") return json(MANAGERS);
		if (url.pathname !== "/api/projects") return undefined;
		return url.searchParams.has("manager") ? some(url) : all(url);
	};
}

function stubAs(role: "admin" | "manager", api: ApiHandler) {
	return stubApi(signedIn, { organization: { ...organization, role }, api });
}

function requestedPaths(
	fetchMock: ReturnType<typeof stubProjects>["fetchMock"],
) {
	return fetchMock.mock.calls.map(
		([input]) => new URL(String(input), "http://localhost").pathname,
	);
}

async function openToolbarList(trigger = "Gerente: Todos") {
	await userEvent.click(await screen.findByRole("button", { name: trigger }));
	const list = await screen.findByRole("dialog", { name: "Gerente" });
	await within(list).findByRole("option", { name: "Carla Mendes" });
	return list;
}

async function openPhoneSheet(trigger = "Filtros") {
	await userEvent.click(screen.getByRole("button", { name: trigger }));
	return screen.findByRole("dialog", { name: "Filtros" });
}

async function openSheetList(sheet: HTMLElement, field: string) {
	await userEvent.click(
		await within(sheet).findByRole("button", { name: field }),
	);
	await within(sheet).findByRole("option", { name: "Carla Mendes" });
}

describe("the manager filter", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	test("lets the admin filter by manager from the toolbar, keeping it in the address", async () => {
		const { fetchMock } = stubAs("admin", adminApi(26, 3));

		const { router } = renderAt("/projects");
		const list = await openToolbarList();
		expect(
			within(list).getByRole("combobox", { name: "Buscar gerente" }),
		).toHaveFocus();
		expect(
			within(list).getByRole("option", { name: "Todos os gerentes" }),
		).toBeChecked();
		await userEvent.click(
			within(list).getByRole("option", { name: "Carla Mendes" }),
		);

		expect(
			await screen.findByRole("button", { name: "Gerente: Carla Mendes" }),
		).toBeInTheDocument();
		expect(await screen.findByText("3 obras")).toBeInTheDocument();
		expect(router.state.location.search).toEqual({ manager: "u-carla" });
		const last = fetchMock.mock.calls
			.map(([input]) => new URL(String(input), "http://localhost"))
			.filter((url) => url.pathname === "/api/projects")
			.at(-1);
		expect(last?.searchParams.get("manager")).toBe("u-carla");
	});

	test("reopens the list filtered by the manager in the address", async () => {
		stubAs("admin", adminApi(26, 3));

		renderAt("/projects?manager=u-diego");

		expect(
			await screen.findByRole("button", { name: "Gerente: Diego Almeida" }),
		).toBeInTheDocument();
		expect(await screen.findByText("3 obras")).toBeInTheDocument();
	});

	test("counts as an active filter and “Limpar filtros” clears it", async () => {
		stubAs("admin", adminApi(26, 3));

		const { router } = renderAt("/projects?manager=u-carla");
		await screen.findByText("3 obras");
		await userEvent.click(
			screen.getByRole("button", { name: "Limpar filtros" }),
		);

		expect(await screen.findByText("26 obras")).toBeInTheDocument();
		expect(router.state.location.search).toEqual({});
		expect(
			screen.getByRole("button", { name: "Gerente: Todos" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Limpar filtros" }),
		).not.toBeInTheDocument();
	});

	test("does not offer “Limpar filtros” with nothing filtered", async () => {
		stubAs("admin", adminApi(26));

		renderAt("/projects");
		await screen.findByText("26 obras");

		expect(
			screen.queryByRole("button", { name: "Limpar filtros" }),
		).not.toBeInTheDocument();
	});

	test("is not offered to a manager, who never asks for the managers either", async () => {
		const { fetchMock } = stubAs("manager", adminApi(26));

		renderAt("/projects");
		await screen.findByText("26 obras");

		expect(
			screen.queryByRole("button", { name: /^Gerente:/ }),
		).not.toBeInTheDocument();
		expect(requestedPaths(fetchMock)).not.toContain("/api/projects/managers");
	});

	test("a manager's address filter neither shows nor counts", async () => {
		setViewport("phone");
		const { fetchMock } = stubAs("manager", adminApi(26, 3));

		renderAt("/projects?manager=u-carla");
		await screen.findByText("26 obras");

		expect(screen.getByRole("button", { name: "Filtros" })).toHaveTextContent(
			/^Filtros$/,
		);
		const asked = fetchMock.mock.calls
			.map(([input]) => new URL(String(input), "http://localhost"))
			.filter((url) => url.pathname === "/api/projects")
			.at(-1);
		expect(asked?.searchParams.has("manager")).toBe(false);
	});

	test("searches by any part of the name, ignoring accents (#396)", async () => {
		stubAs("admin", adminApi(26, 3));

		renderAt("/projects");
		const list = await openToolbarList();
		const search = within(list).getByRole("combobox", {
			name: "Buscar gerente",
		});
		const shown = () =>
			within(list)
				.getAllByRole("option")
				.map((option) => option.textContent);
		await userEvent.type(search, "vini");
		expect(shown()).toEqual(["Vinícius Araújo"]);

		await userEvent.clear(search);
		await userEvent.type(search, "araujo");
		expect(shown()).toEqual(["Vinícius Araújo"]);

		await userEvent.type(search, "zz");
		expect(within(list).queryByRole("option")).not.toBeInTheDocument();
		expect(list).toHaveTextContent(
			"Nenhum gerente encontrado para “araujozz”.",
		);
	});

	test("applies with Enter and closes with Esc without changing anything (#396)", async () => {
		stubAs("admin", adminApi(26, 3));

		const { router } = renderAt("/projects");
		await openToolbarList();
		await userEvent.keyboard("{ArrowDown}{Escape}");

		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		expect(router.state.location.search).toEqual({});
		const trigger = screen.getByRole("button", { name: "Gerente: Todos" });
		expect(trigger).toHaveFocus();

		await openToolbarList();
		await userEvent.keyboard("diego{Enter}");

		await waitFor(() => {
			expect(router.state.location.search).toEqual({ manager: "u-diego" });
		});
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Gerente: Diego Almeida" }),
		).toHaveFocus();
	});

	test("chooses a manager inside the phone's sheet, applied on “Ver N obras” (#396)", async () => {
		setViewport("phone");
		stubAs("admin", adminApi(26, 3));

		const { router } = renderAt("/projects");
		await screen.findByText("Obra 1");
		const sheet = await openPhoneSheet();
		await openSheetList(sheet, "Gerente: Todos os gerentes");
		expect(sheet).toHaveAccessibleName("Gerente");
		expect(
			within(sheet).getByRole("heading", { name: "Gerente" }),
		).toHaveFocus();

		await userEvent.click(
			within(sheet).getByRole("option", { name: "Carla Mendes" }),
		);

		expect(sheet).toHaveAccessibleName("Filtros");
		expect(sheet).toHaveAccessibleDescription("1 filtro ativo");
		expect(
			within(sheet).getByRole("button", { name: "Gerente: Carla Mendes" }),
		).toHaveFocus();
		expect(router.state.location.search).toEqual({});
		await userEvent.click(
			await within(sheet).findByRole("button", { name: "Ver 3 obras" }),
		);
		await waitFor(() => {
			expect(router.state.location.search).toEqual({ manager: "u-carla" });
		});
		expect(
			screen.getByRole("button", { name: "Filtros, 1 ativo" }),
		).toBeInTheDocument();
	});

	test("the phone's sheet keeps the choice on “Voltar” and reopens on the filters (#396)", async () => {
		setViewport("phone");
		stubAs("admin", adminApi(26, 3));

		renderAt("/projects?manager=u-carla");
		await screen.findByText("3 obras");
		let sheet = await openPhoneSheet("Filtros, 1 ativo");
		await openSheetList(sheet, "Gerente: Carla Mendes");
		expect(
			within(sheet).getByRole("option", { name: "Carla Mendes" }),
		).toBeChecked();
		await userEvent.click(
			within(sheet).getByRole("button", { name: "Voltar aos filtros" }),
		);
		expect(
			within(sheet).getByRole("button", { name: "Gerente: Carla Mendes" }),
		).toHaveFocus();

		await openSheetList(sheet, "Gerente: Carla Mendes");
		await userEvent.click(
			within(sheet).getByRole("button", { name: "Fechar" }),
		);
		await waitFor(() => {
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		});
		sheet = await openPhoneSheet("Filtros, 1 ativo");
		expect(sheet).toHaveAccessibleName("Filtros");
	});

	test("the phone's sheet clears the manager with “Limpar filtros”", async () => {
		setViewport("phone");
		stubAs("admin", adminApi(26, 3));

		renderAt("/projects?manager=u-carla");
		await screen.findByText("3 obras");
		const sheet = await openPhoneSheet("Filtros, 1 ativo");

		await userEvent.click(
			within(sheet).getByRole("button", { name: "Limpar filtros" }),
		);

		expect(
			within(sheet).getByRole("button", {
				name: "Gerente: Todos os gerentes",
			}),
		).toBeInTheDocument();
	});

	test("the phone's sheet has no manager field for a manager", async () => {
		setViewport("phone");
		stubAs("manager", adminApi(26));

		renderAt("/projects");
		await screen.findByText("Obra 1");
		const sheet = await openPhoneSheet();

		expect(
			within(sheet).queryByRole("button", { name: /^Gerente:/ }),
		).not.toBeInTheDocument();
	});

	test("each active filter on the phone is a chip that removes only itself (#396)", async () => {
		setViewport("phone");
		stubAs("admin", adminApi(26, 3));

		const { router } = renderAt("/projects?status=delivered&manager=u-carla");
		await userEvent.click(
			await screen.findByRole("button", {
				name: "Remover filtro Gerente: Carla Mendes",
			}),
		);

		await waitFor(() => {
			expect(router.state.location.search).toEqual({ status: "delivered" });
		});
		await userEvent.click(
			screen.getByRole("button", { name: "Remover filtro Status: Entregue" }),
		);
		await waitFor(() => {
			expect(router.state.location.search).toEqual({});
		});
		expect(
			screen.queryByRole("button", { name: /^Remover filtro/ }),
		).not.toBeInTheDocument();
	});

	test("a manager with no project keeps the toolbar and a way back", async () => {
		stubAs("admin", adminApi(26, 0));

		renderAt("/projects?manager=u-carla");

		expect(
			await screen.findByRole("heading", { name: "Nenhuma obra encontrada" }),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("button", { name: "Gerente: Carla Mendes" }),
		).toBeInTheDocument();
		await userEvent.click(
			within(screen.getByRole("status")).getByRole("button", {
				name: "Limpar filtros",
			}),
		);
		expect(await screen.findByText("26 obras")).toBeInTheDocument();
	});
});

describe("an empty list, by role", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("invites the admin to create the first project (O5)", async () => {
		stubAs("admin", adminApi(0));

		renderAt("/projects");

		expect(
			await screen.findByRole("heading", { name: "Nenhuma obra ainda" }),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				"Crie a primeira obra da construtora para começar a mapear pendências.",
			),
		).toBeInTheDocument();
		expect(screen.queryByText("Nenhuma obra por aqui")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: /^Gerente:/ }),
		).not.toBeInTheDocument();
	});

	test("tells a manager the admin will link them (O7)", async () => {
		stubAs("manager", adminApi(0));

		renderAt("/projects");

		expect(
			await screen.findByRole("heading", { name: "Nenhuma obra por aqui" }),
		).toBeInTheDocument();
		expect(screen.queryByText("Nenhuma obra ainda")).not.toBeInTheDocument();
	});

	test("waits for the role instead of flashing the wrong empty state", async () => {
		stubAs("admin", (url) =>
			url.pathname === "/api/organization"
				? new Promise<Response>(() => {})
				: adminApi(0)(url),
		);

		renderAt("/projects");

		expect(
			await screen.findByRole("status", { name: "Carregando obras" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("heading", { name: "Nenhuma obra por aqui" }),
		).not.toBeInTheDocument();
	});
});
