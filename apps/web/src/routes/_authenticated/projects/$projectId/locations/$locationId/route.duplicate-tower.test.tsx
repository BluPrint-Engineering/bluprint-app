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
} from "@/test/locationDuplicate";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

describe("duplicating a tower (R9a)", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("asks for the next letter and says what the copy uses of the reserva", async () => {
		const { towerA, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(towerA.id));

		const dialog = await openDuplicate("Ações da torre", "Duplicar torre");

		expect(
			within(dialog).getByRole("heading", { name: "Duplicar a Torre A" }),
		).toBeInTheDocument();
		expect(nameField(dialog)).toHaveValue("Torre C");
		expect(within(dialog).getByText("Único na obra.")).toBeInTheDocument();
		expect(
			plain((await within(dialog).findByText(/^Usa 8 das/)).textContent),
		).toBe("Usa 8 das 12 unidades que restam nesta obra. Depois, sobram 4.");
	});

	test("sends the whole tower in one request and confirms it", async () => {
		const { towerA, several } = build();
		const api = writableApi(obra(), several, {
			remaining: 12,
			subtreeRooms: [],
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(towerA.id));
		const dialog = await openDuplicate("Ações da torre", "Duplicar torre");
		await within(dialog).findByText(/^Usa 8 das/);

		await submit(dialog);

		expect(await screen.findByText("Torre C criada.")).toBeInTheDocument();
		await waitFor(() =>
			expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
		);
		expect(api.created).toHaveLength(1);
		const [sent] = api.created;
		expect(sent?.typologies).toEqual([]);
		expect(sent?.locations.map(({ type, name }) => [type, name])).toEqual([
			["tower", "Torre C"],
			["floor", "9º andar"],
			["unit", "901"],
			["unit", "902"],
			["unit", "903"],
			["unit", "904"],
			["common_area", "Hall"],
			["floor", "10º andar"],
			["unit", "1001"],
			["unit", "1002"],
			["common_area", "Salão de festas"],
		]);
		expect(api.roomsRead).toEqual([towerA.id]);
	});
});
