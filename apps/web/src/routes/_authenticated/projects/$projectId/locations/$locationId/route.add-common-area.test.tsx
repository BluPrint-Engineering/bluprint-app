import { LOCATION_NAME_TAKEN } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	bodyOf,
	build,
	obra,
	pathOf,
	sectionOf,
	user,
} from "@/test/locationAdd";
import { nth } from "@/test/nth";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { tower } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

describe("adding a common area", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("adds one to the tower from the end of its list", async () => {
		const { towerA, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(towerA.id));

		await user.click(
			await screen.findByRole("button", { name: "Adicionar área comum" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Adicionar área comum" }),
			"Academia",
		);
		await user.keyboard("{Enter}");

		await waitFor(() => expect(api.created).toHaveLength(1));
		expect(bodyOf(nth(api.created, 0))).toMatchObject({
			parentId: towerA.id,
			type: "common_area",
			name: "Academia",
		});
		expect(bodyOf(nth(api.created, 0))).not.toHaveProperty("position");
		expect(
			await within(sectionOf("Áreas comuns da torre")).findByRole("link", {
				name: "Academia",
			}),
		).toBeInTheDocument();
	});

	test("says what the area uses of the reserva, like a unit (L8)", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(ninth.id));

		await user.click(
			await screen.findByRole("button", { name: "Adicionar área comum" }),
		);

		expect(
			await screen.findByText("Usa 1 das 12 unidades que restam nesta obra."),
		).toBeInTheDocument();
	});

	test("says the only unit left in the singular on the tower's row", async () => {
		const { towerA, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 1 }).handler,
		});
		renderAt(pathOf(towerA.id));

		await user.click(
			await screen.findByRole("button", { name: "Adicionar área comum" }),
		);

		expect(
			await screen.findByText("Usa 1 da única unidade que resta nesta obra."),
		).toBeInTheDocument();
	});

	test("gives the admin the link to change the reserva on the tower's row once it is over (L8)", async () => {
		const { towerA, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("admin"), several, { remaining: 0 }).handler,
		});
		renderAt(pathOf(towerA.id));

		const row = await screen.findByRole("button", {
			name: "Adicionar área comum",
		});
		await waitFor(() => expect(row).toHaveAttribute("aria-disabled", "true"));
		expect(row).toHaveAccessibleDescription(
			"A reserva da obra acabou. Alterar reserva",
		);

		await user.click(screen.getByRole("button", { name: "Alterar reserva" }));

		expect(
			await screen.findByRole("dialog", { name: "Alterar reserva" }),
		).toBeInTheDocument();
	});

	test("opens the same form from the tower's page menu", async () => {
		const { towerA, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(towerA.id));

		await user.click(
			await screen.findByRole("button", { name: "Ações da torre" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Adicionar área comum" }),
		);

		const field = await screen.findByRole("textbox", {
			name: "Adicionar área comum",
		});
		await waitFor(() => expect(field).toHaveFocus());
	});

	test("lists a tower without floors with its add row too (T3)", async () => {
		const { several } = build();
		const bare = tower("Torre C");
		several.towers.push(bare);
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});

		renderAt(pathOf(bare.id));

		expect(
			await screen.findByRole("heading", {
				name: "A Torre C ainda não tem andares",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "Adicionar área comum" }),
		).toBeInTheDocument();
	});

	test("says the name is taken where the area would go", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, {
				remaining: 12,
				create: () => problem(409, LOCATION_NAME_TAKEN, { names: ["Hall"] }),
			}).handler,
		});
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar área comum" }),
		);
		await user.type(
			screen.getByRole("textbox", { name: "Adicionar área comum" }),
			"Hall",
		);

		await user.keyboard("{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Já existe uma área comum Hall neste andar.",
		);
	});
});
