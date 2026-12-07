import { LOCATION_NAME_TAKEN, NO_UNITS_LEFT } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	bodyOf,
	build,
	EXHAUSTED,
	obra,
	pathOf,
	sectionOf,
	user,
} from "@/test/locationAdd";
import { nth } from "@/test/nth";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { floor, structureOf } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

describe("adding a unit on a floor", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("offers the add rows at the end of each list (F2)", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });

		renderAt(pathOf(ninth.id));

		const units = await screen.findByRole("heading", { name: "Unidades" });
		expect(units).toBeInTheDocument();
		expect(
			within(sectionOf("Unidades")).getByRole("button", {
				name: "Adicionar unidade",
			}),
		).not.toHaveAttribute("aria-disabled");
		expect(
			within(sectionOf("Áreas comuns do andar")).getByRole("button", {
				name: "Adicionar área comum",
			}),
		).toBeEnabled();
	});

	test("turns the row into a form with the next number and what it uses of the reserva (F3)", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(ninth.id));

		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		const field = screen.getByRole("textbox", { name: "Adicionar unidade" });
		expect(field).toHaveValue("905");
		expect(field).toHaveFocus();
		expect(field).toHaveClass("font-mono");
		expect(
			await screen.findByText("Usa 1 das 12 unidades que restam nesta obra."),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Adicionar" })).toBeEnabled();
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled();
	});

	test("says the only unit left in the singular (F3)", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 1 }).handler,
		});
		renderAt(pathOf(ninth.id));

		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		expect(
			await screen.findByText("Usa 1 da única unidade que resta nesta obra."),
		).toBeInTheDocument();
	});

	test("suggests a number from the floor's own number when it has no unit yet", async () => {
		const { several, towerA } = build();
		const empty = floor("10º andar");
		towerA.floors.push(empty);
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(empty.id));

		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		expect(
			screen.getByRole("textbox", { name: "Adicionar unidade" }),
		).toHaveValue("1001");
	});

	test("adds the unit with Enter, at the end of the floor, and shows it in the list", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.keyboard("{Enter}");

		await waitFor(() => {
			expect(
				within(sectionOf("Unidades")).getByRole("link", { name: /^905/ }),
			).toBeInTheDocument();
		});
		const sent = bodyOf(nth(api.created, 0));
		expect(api.created).toHaveLength(1);
		expect(sent).toMatchObject({
			parentId: ninth.id,
			type: "unit",
			name: "905",
		});
		expect(sent).not.toHaveProperty("position");
		expect(sent.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(
			screen.queryByRole("textbox", { name: "Adicionar unidade" }),
		).not.toBeInTheDocument();
		expect(
			await screen.findByText("Andar · Torre A · 5 unidades"),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Adicionar unidade" }));
		expect(
			await screen.findByText("Usa 1 das 11 unidades que restam nesta obra."),
		).toBeInTheDocument();
	});

	test("takes the name the person typed, trimmed", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);
		const field = screen.getByRole("textbox", { name: "Adicionar unidade" });

		await user.clear(field);
		await user.type(field, "  910 ");
		await user.click(screen.getByRole("button", { name: "Adicionar" }));

		await waitFor(() => expect(api.created).toHaveLength(1));
		expect(bodyOf(nth(api.created, 0)).name).toBe("910");
	});

	test("cancels with Escape, sending nothing, and puts the focus back on the row", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.keyboard("{Escape}");

		const row = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		expect(row).toHaveFocus();
		expect(api.created).toHaveLength(0);
		expect(
			screen.queryByRole("textbox", { name: "Adicionar unidade" }),
		).not.toBeInTheDocument();
	});

	test("cancels with the Cancelar button", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		expect(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		).toBeInTheDocument();
		expect(api.created).toHaveLength(0);
	});

	test("asks for a name before sending anything", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);
		await user.clear(
			screen.getByRole("textbox", { name: "Adicionar unidade" }),
		);

		await user.click(screen.getByRole("button", { name: "Adicionar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Informe o nome.",
		);
		expect(api.created).toHaveLength(0);
	});

	test("says the name is taken in the tower, in the field, in place of the hint (F4)", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () => problem(409, LOCATION_NAME_TAKEN, { names: ["903"] }),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);
		const field = screen.getByRole("textbox", { name: "Adicionar unidade" });
		await user.clear(field);
		await user.type(field, "903");

		await user.keyboard("{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Já existe a unidade 903 na Torre A.",
		);
		expect(field).toHaveAttribute("aria-invalid", "true");
		expect(
			screen.queryByText(/unidades que restam nesta obra/),
		).not.toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: "Adicionar unidade" })).toBe(
			field,
		);

		await user.type(field, "5");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	test("keeps the tower's name out of the error when the obra has a single tower", async () => {
		const { ninth, towerA } = build();
		const single = structureOf([towerA]);
		stubApi(signedIn, {
			api: writableApi(obra(), single, {
				remaining: 12,
				create: () => problem(409, LOCATION_NAME_TAKEN, { names: ["905"] }),
			}).handler,
		});
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.keyboard("{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Já existe a unidade 905 nesta torre.",
		);
	});

	test("says the unit could not be added when the request fails, keeping the form", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () => json({}, 500),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.keyboard("{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Não foi possível adicionar. Confira sua conexão e tente de novo.",
		);
		expect(
			screen.getByRole("textbox", { name: "Adicionar unidade" }),
		).toHaveValue("905");
	});

	test("shows the error in the field and the new count when the last place was taken first (NO_UNITS_LEFT)", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () => {
				api.state.units.remaining = 0;
				return problem(409, NO_UNITS_LEFT, { requested: 1, available: 0 });
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await user.click(
			await screen.findByRole("button", { name: "Adicionar unidade" }),
		);

		await user.keyboard("{Enter}");

		expect(await screen.findByRole("alert")).toHaveTextContent(EXHAUSTED);
		expect(
			screen.getByRole("textbox", { name: "Adicionar unidade" }),
		).toHaveAttribute("aria-invalid", "true");

		await user.click(screen.getByRole("button", { name: "Cancelar" }));

		const row = await screen.findByRole("button", {
			name: "Adicionar unidade",
		});
		expect(row).toHaveAttribute("aria-disabled", "true");
		await waitFor(() => expect(row).toHaveFocus());
		expect(
			within(sectionOf("Unidades")).getByText("A reserva da obra acabou.", {
				exact: false,
			}),
		).toBeInTheDocument();
	});
});
