import { PROJECT_DELIVERED } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { nth } from "@/test/nth";
import {
	OBRA_PATH,
	obra,
	openAddMenu,
	sectionOf,
	user,
} from "@/test/projectAdd";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	numberedFloors,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

function severalTowers() {
	return structureOf(
		[
			tower("Torre A", numberedFloors(1, 2, 2), ["Salão de festas"]),
			tower("Torre B", numberedFloors(1, 2, 2)),
		],
		["Guarita"],
	);
}

describe("several towers (E2)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("opens a menu with Torre, Área comum da obra and, under the assistant, one item per tower that can grow", async () => {
		const structure = severalTowers();
		stubApi(signedIn, {
			api: writableApi(obra(), structure).handler,
		});
		renderAt(OBRA_PATH);

		await openAddMenu();

		const items = await screen.findAllByRole("menuitem");
		expect(items.map((item) => item.textContent)).toEqual([
			"Torre",
			"Área comum da obra",
			"Adicionar andares à Torre A",
			"Adicionar andares à Torre B",
		]);
		expect(screen.getByText("Montar com o assistente")).toBeInTheDocument();
		const [, second] = structure.towers;
		expect(
			screen.getByRole("menuitem", { name: "Adicionar andares à Torre B" }),
		).toHaveAttribute(
			"href",
			`/projects/${obra().id}/structure/new?tower=${second?.id}`,
		);
	});

	test("adds a tower named after the next letter and shows its card", async () => {
		const api = writableApi(obra(), severalTowers());
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);
		await openAddMenu();

		await user.click(await screen.findByRole("menuitem", { name: "Torre" }));

		const field = await screen.findByRole("textbox", { name: "Nome da torre" });
		expect(field).toHaveValue("Torre C");
		await waitFor(() => expect(field).toHaveFocus());
		await user.clear(field);
		await user.type(field, "Torre Verde");
		await user.keyboard("{Enter}");

		expect(
			await screen.findByRole("link", { name: /^Torre Verde/ }),
		).toBeInTheDocument();
		expect(nth(nth(api.created, 0).locations, 0)).toMatchObject({
			parentId: null,
			type: "tower",
			name: "Torre Verde",
		});
		expect(nth(nth(api.created, 0).locations, 0)).not.toHaveProperty(
			"position",
		);
		expect(
			screen.queryByRole("textbox", { name: "Nome da torre" }),
		).not.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Adicionar" })).toHaveFocus(),
		);
	});

	test("returns focus to the Adicionar menu when the tower form is cancelled", async () => {
		const api = writableApi(obra(), severalTowers());
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);
		await openAddMenu();
		await user.click(await screen.findByRole("menuitem", { name: "Torre" }));
		const field = await screen.findByRole("textbox", { name: "Nome da torre" });
		await waitFor(() => expect(field).toHaveFocus());

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(field).not.toBeInTheDocument();
		await waitFor(() =>
			expect(screen.getByRole("button", { name: "Adicionar" })).toHaveFocus(),
		);
		expect(api.created).toHaveLength(0);
	});

	test("adds a common area of the obra at the end of its list", async () => {
		const api = writableApi(obra(), severalTowers());
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);
		await openAddMenu();

		await user.click(
			await screen.findByRole("menuitem", { name: "Área comum da obra" }),
		);

		const field = await screen.findByRole("textbox", {
			name: "Adicionar área comum",
		});
		expect(field).toHaveValue("");
		await user.type(field, "Academia");
		await user.keyboard("{Enter}");

		const areas = sectionOf("Áreas comuns da obra");
		await within(areas).findByRole("link", { name: "Academia" });
		expect(
			within(areas)
				.getAllByRole("link")
				.map((link) => link.textContent),
		).toEqual(["Guarita", "Academia"]);
		const sent = nth(nth(api.created, 0).locations, 0);
		expect(sent).toMatchObject({
			parentId: null,
			type: "common_area",
			name: "Academia",
		});
		expect(sent).not.toHaveProperty("position");
	});

	test("adds a common area of the obra from the end of its list", async () => {
		const api = writableApi(obra(), severalTowers());
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);

		await user.click(
			await screen.findByRole("button", { name: "Adicionar área comum" }),
		);

		expect(
			await screen.findByRole("textbox", { name: "Adicionar área comum" }),
		).toBeInTheDocument();
	});

	test("gives each common area of the obra a menu to rename it", async () => {
		stubApi(signedIn, {
			api: writableApi(obra(), severalTowers()).handler,
		});
		renderAt(OBRA_PATH);

		await user.click(
			await screen.findByRole("button", {
				name: "Ações da área comum Guarita",
			}),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Renomear" }));

		const dialog = await screen.findByRole("dialog");
		expect(
			within(dialog).getByRole("heading", { name: "Renomear a área comum" }),
		).toBeInTheDocument();
		expect(within(dialog).getByRole("textbox", { name: "Nome" })).toHaveValue(
			"Guarita",
		);
	});

	test("turns read-only and drops the tower form when a write answers PROJECT_DELIVERED", async () => {
		const api = writableApi(obra(), severalTowers(), {
			create: () => {
				api.state.summary = obra("manager", true);
				return json(
					{
						type: "about:blank",
						title: "Conflict",
						status: 409,
						code: PROJECT_DELIVERED,
					},
					409,
				);
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(OBRA_PATH);
		await openAddMenu();
		await user.click(await screen.findByRole("menuitem", { name: "Torre" }));
		await screen.findByRole("textbox", { name: "Nome da torre" });

		await user.keyboard("{Enter}");

		await waitFor(() =>
			expect(
				screen.queryByRole("textbox", { name: "Nome da torre" }),
			).not.toBeInTheDocument(),
		);
		expect(
			within(screen.getByRole("main")).queryByRole("button"),
		).not.toBeInTheDocument();
	});

	test("shows a delivered obra with no add menu and no row menus (E5)", async () => {
		stubApi(signedIn, {
			api: writableApi(obra("admin", true), severalTowers()).handler,
		});

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", { name: "Torres" }),
		).toBeInTheDocument();
		expect(
			within(screen.getByRole("main")).queryByRole("button"),
		).not.toBeInTheDocument();
	});
});
