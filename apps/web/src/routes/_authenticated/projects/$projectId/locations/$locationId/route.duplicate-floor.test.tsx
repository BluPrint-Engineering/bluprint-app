import { screen, within } from "@testing-library/react";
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
import { renderAt, signedIn, stubApi } from "@/test/renderApp";
import { writableApi } from "@/test/structureApi/writable";

describe("duplicating a floor", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("asks for the floor above the top one", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, {
			api: writableApi(obra(), several, { remaining: 12 }).handler,
		});
		renderAt(pathOf(ninth.id));

		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");

		expect(
			within(dialog).getByRole("heading", { name: "Duplicar o 9º andar" }),
		).toBeInTheDocument();
		expect(nameField(dialog)).toHaveValue("11º andar");
		expect(within(dialog).getByText("Único na torre.")).toBeInTheDocument();
		expect(
			plain((await within(dialog).findByText(/^Usa 5 das/)).textContent),
		).toBe("Usa 5 das 12 unidades que restam nesta obra. Depois, sobram 7.");
	});

	test("renumbers the units by the new number and shows the floor on the façade", async () => {
		const { ninth, towerA, several } = build();
		const api = writableApi(obra(), several, { remaining: 12 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");
		await typeName(dialog, "13º andar");

		await submit(dialog);

		expect(await screen.findByText("13º andar criado.")).toBeInTheDocument();
		const [sent] = api.created;
		expect(
			sent?.locations.map(({ type, name, parentId }) => [type, name, parentId]),
		).toEqual([
			["floor", "13º andar", towerA.id],
			["unit", "1301", expect.any(String)],
			["unit", "1302", expect.any(String)],
			["unit", "1303", expect.any(String)],
			["unit", "1304", expect.any(String)],
			["common_area", "Hall", expect.any(String)],
		]);
		expect(sent?.copy).toBe(true);
		expect(sent?.locations[1]?.typologyId).toBe(
			nth(ninth.units, 0).typology?.id,
		);
		expect(sent?.locations[3]).not.toHaveProperty("typologyId");

		await user.click(await screen.findByRole("link", { name: "Torre A" }));
		const facade = await screen.findByRole("list", {
			name: "Fachada da Torre A",
		});
		expect(
			await within(facade).findByRole("link", { name: "Unidade 1301" }),
		).toBeInTheDocument();
	});

	test("keeps the rooms and the changes the units were read with", async () => {
		const { ninth, several } = build();
		const [first] = ninth.units;
		const api = writableApi(obra(), several, {
			remaining: 12,
			subtreeRooms: [
				{
					id: first?.id ?? "",
					rooms: [
						{
							id: "0190c000-0000-7000-8000-000000000001",
							name: "Sala de estar",
							typologyRoomId: "0190c000-0000-7000-8000-0000000000a1",
							renamed: true,
						},
						{
							id: "0190c000-0000-7000-8000-000000000002",
							name: "Varanda",
							typologyRoomId: null,
							renamed: false,
						},
					],
					droppedRooms: [
						{
							typologyRoomId: "0190c000-0000-7000-8000-0000000000a2",
							name: "Lavanderia",
						},
					],
					disciplines: [],
				},
			],
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		const dialog = await openDuplicate("Ações do andar", "Duplicar andar");

		await submit(dialog);

		await screen.findByText("11º andar criado.");
		const copy = api.created[0]?.locations[1];
		expect(copy?.rooms).toEqual([
			{
				id: expect.any(String),
				name: "Sala de estar",
				typologyRoomId: "0190c000-0000-7000-8000-0000000000a1",
				renamed: true,
			},
			{ id: expect.any(String), name: "Varanda" },
		]);
		expect(copy?.droppedRooms).toEqual([
			"0190c000-0000-7000-8000-0000000000a2",
		]);
		expect(copy?.rooms?.[0]?.id).not.toBe(
			"0190c000-0000-7000-8000-000000000001",
		);
	});
});
