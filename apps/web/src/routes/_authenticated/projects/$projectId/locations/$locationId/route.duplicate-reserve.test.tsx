import { NO_UNITS_LEFT } from "@bluprint/shared";
import { within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	build,
	obra,
	openDuplicate,
	pathOf,
	submit,
} from "@/test/locationDuplicate";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

describe("duplicating past the reserva (R9b)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("refuses a floor that does not fit and tells the manager to ask the admin", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra("manager"), several, { remaining: 2 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"Duplicar o 9º andar usa 5 unidades e restam 2.",
		);
		expect(
			within(dialog).queryByRole("button", { name: "Alterar reserva" }),
		).not.toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "Duplicar" }),
		).toBeDisabled();
		expect(within(dialog).queryByText(/^Usa /)).not.toBeInTheDocument();
	});

	test("counts the common areas of the copy against what remains (M1)", async () => {
		const small = floor("2º andar", ["201", "202"], ["Hall"]);
		const towerC = tower("Torre C", [small]);
		const api = writableApi(obra("manager"), structureOf([towerC]), {
			remaining: 2,
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(small.id));

		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"Duplicar o 2º andar usa 3 unidades e restam 2.",
		);
		expect(
			within(dialog).getByRole("button", { name: "Duplicar" }),
		).toBeDisabled();
		expect(api.created).toEqual([]);
	});

	test("says the reserva is over when nothing remains", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("manager"), several, { remaining: 0 }).handler,
		});
		renderAt(pathOf(ninth.id));

		const dialog = await openDuplicate(
			"Ações da unidade 903",
			"Duplicar unidade",
		);

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"Duplicar a unidade 903 usa 1 unidade e a reserva da obra acabou.",
		);
		expect(
			within(dialog).getByRole("button", { name: "Duplicar" }),
		).toBeDisabled();
	});

	test("gives the admin the link to change the reserva", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra("admin"), several, { remaining: 2 }).handler,
		});
		renderAt(pathOf(ninth.id));

		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");

		expect(
			await within(dialog).findByRole("button", { name: "Alterar reserva" }),
		).toBeInTheDocument();
		expect(
			within(dialog).getByRole("button", { name: "Duplicar" }),
		).toBeDisabled();
	});

	test("lands in the same state with the server's numbers when the places were taken first", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra("manager"), several, {
			remaining: 12,
			create: () => {
				api.state.units.remaining = 3;
				return problem(409, NO_UNITS_LEFT, { requested: 5, available: 3 });
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");
		await within(dialog).findByText(/^Usa 5 das/);

		await submit(dialog);

		expect(await within(dialog).findByRole("alert")).toHaveTextContent(
			"Duplicar o 9º andar usa 5 unidades e restam 3.",
		);
		expect(
			within(dialog).getByRole("button", { name: "Duplicar" }),
		).toBeDisabled();
		expect(dialog).toBeInTheDocument();
	});
});
