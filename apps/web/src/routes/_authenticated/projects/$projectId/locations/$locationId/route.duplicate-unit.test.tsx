import {
	LOCATION_NAME_TAKEN,
	LOCATION_NOT_FOUND,
	TYPOLOGY_ROOM_INVALID,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	build,
	nameField,
	obra,
	openDuplicate,
	pathOf,
	plain,
	submit,
	typeName,
	user,
} from "@/test/locationDuplicate";
import { nth } from "@/test/nth";
import { json, problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";
import { setViewport } from "@/test/viewport";

describe("duplicating a unit", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("asks for the next number on the floor in the unit's own font", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(ninth.id));

		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		expect(
			within(dialog).getByRole("heading", { name: "Duplicar a unidade 903" }),
		).toBeInTheDocument();
		expect(nameField(dialog)).toHaveValue("905");
		expect(nameField(dialog)).toHaveClass("font-mono");
		expect(
			plain((await within(dialog).findByText(/^Usa 1 das/)).textContent),
		).toBe("Usa 1 das 12 unidades que restam nesta obra. Depois, sobram 11.");
	});

	test("says the only unit left in the singular", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 1 }).handler,
		});
		renderAt(pathOf(ninth.id));

		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		expect(
			plain((await within(dialog).findByText(/^Usa 1 da única/)).textContent),
		).toBe("Usa 1 da única unidade que resta nesta obra. Depois, sobram 0.");
		expect(
			within(dialog).getByRole("button", { name: "Duplicar" }),
		).toBeEnabled();
	});

	test("adds the copy to the end of the floor with the same typology and refreshes the list", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 901",
			"Duplicar unidade",
		);

		await submit(dialog);

		expect(await screen.findByText("Unidade 905 criada.")).toBeInTheDocument();
		expect(api.created[0]?.locations).toEqual([
			{
				id: expect.any(String),
				parentId: ninth.id,
				type: "unit",
				name: "905",
				typologyId: nth(ninth.units, 0).typology?.id,
				rooms: [],
			},
		]);
		expect(
			await screen.findByRole("link", { name: /^905/ }),
		).toBeInTheDocument();
	});

	test("is offered on the unit's own page", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(nth(ninth.units, 2).id));

		const dialog = await openDuplicate("Ações da unidade", "Duplicar unidade");

		expect(nameField(dialog)).toHaveValue("905");
	});

	test("works in the bottom panel on the phone", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		setViewport("phone");
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		await typeName(dialog, "906");
		await user.keyboard("{Enter}");

		expect(await screen.findByText("Unidade 906 criada.")).toBeInTheDocument();
		expect(api.created).toHaveLength(1);
		await waitFor(() => expect(dialog).not.toBeInTheDocument());
	});

	test("stays open with the error in the field when the name is taken (R7)", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () => problem(409, LOCATION_NAME_TAKEN, { names: ["905"] }),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		await submit(dialog);

		expect(
			await within(dialog).findByText("Já existe a unidade 905 na Torre A."),
		).toBeInTheDocument();
		expect(nameField(dialog)).toHaveAttribute("aria-invalid", "true");
		expect(dialog).toBeInTheDocument();
	});

	test("asks for a name before sending", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);
		await user.clear(nameField(dialog));

		await submit(dialog);

		expect(
			await within(dialog).findByText("Informe o nome."),
		).toBeInTheDocument();
		expect(api.created).toHaveLength(0);
	});

	test("says the unit was removed and refreshes the structure when it is gone", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		let structureReads = 0;
		stubApi(signedIn, {
			api: (url, init) => {
				if (url.pathname.endsWith("/subtree-rooms")) {
					return problem(404, LOCATION_NOT_FOUND);
				}
				if (url.pathname.endsWith("/structure") && init?.method !== "POST") {
					structureReads += 1;
				}
				return api.handler(url, init);
			},
		});
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		await submit(dialog);

		expect(
			await within(dialog).findByText(
				"A unidade 903 foi excluída e não pode mais ser duplicada. Feche para ver a estrutura atualizada.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).queryByText(/Confira sua conexão/),
		).not.toBeInTheDocument();
		expect(api.created).toHaveLength(0);
		const readsBefore = structureReads;

		await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

		await waitFor(() => expect(structureReads).toBeGreaterThan(readsBefore));
	});

	test("says the structure changed when the API refuses the copy", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: () => problem(400, TYPOLOGY_ROOM_INVALID),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		await submit(dialog);

		expect(
			await within(dialog).findByText(
				"A estrutura mudou enquanto você duplicava. Recarregue a página e tente de novo.",
			),
		).toBeInTheDocument();
		expect(
			within(dialog).queryByText(/Confira sua conexão/),
		).not.toBeInTheDocument();
	});

	test("shows a failure in the dialog and keeps the copy retryable with the same ids", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			create: (_body, attempt) => (attempt === 1 ? json({}, 500) : undefined),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		await typeName(dialog, "907");
		await submit(dialog);
		expect(
			await within(dialog).findByText(
				"Não foi possível duplicar. Confira sua conexão e tente de novo.",
			),
		).toBeInTheDocument();
		await submit(dialog);

		expect(await screen.findByText("Unidade 907 criada.")).toBeInTheDocument();
		expect(api.created).toHaveLength(2);
		expect(api.created[1]?.locations[0]?.id).toBe(
			api.created[0]?.locations[0]?.id,
		);
	});
});
