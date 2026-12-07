import { NO_UNITS_LEFT } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
	build,
	failure,
	obra,
	pathOf,
	pick,
	user,
} from "@/test/locationRemove";
import { nth } from "@/test/nth";
import { problem, renderAt, signedIn, stubApi } from "@/test/renderApp";
import {
	droppedRoom,
	floor,
	room,
	structureOf,
	tower,
} from "@/test/structureApi/builders";
import { writableApi } from "@/test/structureApi/writable";

afterEach(() => {
	vi.unstubAllGlobals();
	toast.dismiss();
});

describe("removing an empty location at once (R1)", () => {
	test("deletes a unit from the floor's list without asking, and says so with Desfazer", async () => {
		const { ninth, several } = build();
		const unit = nth(ninth.units, 3);
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações da unidade 904", "Remover unidade");

		expect(await screen.findByText("Unidade 904 excluída.")).toBeVisible();
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeVisible();
		expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		expect(api.removed).toEqual([unit.id]);
		await waitFor(() => {
			expect(
				screen.queryByRole("button", { name: "Ações da unidade 904" }),
			).not.toBeInTheDocument();
		});
		expect(
			screen.getByRole("button", { name: "Ações da unidade 903" }),
		).toBeInTheDocument();
	});

	test("draws Desfazer as an outlined button", async () => {
		const { ninth, several } = build();
		stubApi(signedIn, { api: writableApi(obra(), several).handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações da unidade 904", "Remover unidade");

		const undo = await screen.findByRole("button", { name: "Desfazer" });
		expect(undo).toHaveClass("border-border");
		expect(undo).not.toHaveClass("border-transparent");
	});

	test("brings the unit back with the same id, place, typology, rooms and changes when Desfazer is pressed", async () => {
		const { ninth, several } = build();
		const unit = nth(ninth.units, 3);
		const kept = room("Cozinha", { fromType: true });
		const renamed = room("Estar", { fromType: true, renamed: true });
		const own = room("Lavanderia");
		const taken = droppedRoom("Sacada");
		const api = writableApi(obra(), several, {
			details: {
				[unit.id]: {
					position: 3,
					rooms: [renamed, kept, own],
					droppedRooms: [taken],
					changes: 3,
				},
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações da unidade 904", "Remover unidade");

		await user.click(await screen.findByRole("button", { name: "Desfazer" }));

		expect(
			await screen.findByRole("button", { name: "Ações da unidade 904" }),
		).toBeInTheDocument();
		expect(api.created).toEqual([
			{
				typologies: [],
				locations: [
					{
						id: unit.id,
						parentId: ninth.id,
						type: "unit",
						name: "904",
						position: 3,
						typologyId: unit.typology?.id,
						rooms: [
							{
								id: renamed.id,
								name: "Estar",
								typologyRoomId: renamed.typologyRoomId,
								renamed: true,
							},
							{
								id: kept.id,
								name: "Cozinha",
								typologyRoomId: kept.typologyRoomId,
							},
							{ id: own.id, name: "Lavanderia" },
						],
						droppedRooms: [taken.typologyRoomId],
						disciplines: [],
					},
				],
			},
		]);
		await waitFor(() => {
			expect(
				screen.queryByText("Unidade 904 excluída."),
			).not.toBeInTheDocument();
		});
	});

	test("brings a Hall back following the same typology, with its renamed, own and taken-out rooms", async () => {
		const second = floor(
			"2º andar",
			["201"],
			[{ name: "Hall", typology: "Hall padrão" }],
		);
		const hall = nth(second.commonAreas, 0);
		const renamed = room("Corredor", { fromType: true, renamed: true });
		const kept = room("Escada", { fromType: true });
		const own = room("Lixeira");
		const taken = droppedRoom("Elevadores");
		const api = writableApi(
			obra(),
			structureOf([tower("Torre A", [second]), tower("Torre B")]),
			{
				details: {
					[hall.id]: {
						position: 1,
						rooms: [renamed, kept, own],
						droppedRooms: [taken],
						changes: 3,
					},
				},
			},
		);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(second.id));
		await pick("Ações da área comum Hall", "Remover área comum");

		await user.click(await screen.findByRole("button", { name: "Desfazer" }));

		expect(
			await screen.findByRole("button", { name: "Ações da área comum Hall" }),
		).toBeInTheDocument();
		expect(api.created).toEqual([
			{
				typologies: [],
				locations: [
					{
						id: hall.id,
						parentId: second.id,
						type: "common_area",
						name: "Hall",
						position: 1,
						typologyId: hall.typology?.id,
						rooms: [
							{
								id: renamed.id,
								name: "Corredor",
								typologyRoomId: renamed.typologyRoomId,
								renamed: true,
							},
							{
								id: kept.id,
								name: "Escada",
								typologyRoomId: kept.typologyRoomId,
							},
							{ id: own.id, name: "Lixeira" },
						],
						droppedRooms: [taken.typologyRoomId],
						disciplines: [],
					},
				],
			},
		]);
	});

	test("brings a unit without a typology back with its rooms and none taken out", async () => {
		const { ninth, several } = build();
		const unit = nth(ninth.units, 1);
		const own = room("Sala");
		const api = writableApi(obra(), several, {
			details: { [unit.id]: { position: 1, rooms: [own] } },
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações da unidade 902", "Remover unidade");

		await user.click(await screen.findByRole("button", { name: "Desfazer" }));

		await waitFor(() => expect(api.created).toHaveLength(1));
		expect(api.created[0]?.locations).toEqual([
			{
				id: unit.id,
				parentId: ninth.id,
				type: "unit",
				name: "902",
				position: 1,
				rooms: [{ id: own.id, name: "Sala" }],
				disciplines: [],
			},
		]);
	});

	const PINTURA = "0190c000-0000-7000-8000-0000000000d1";
	const PISCINA = "0190c000-0000-7000-8000-0000000000d2";
	const HIDRAULICA = "0190c000-0000-7000-8000-0000000000d3";

	test.each([
		[
			"a unit with Piscina turned on",
			"902",
			"Ações da unidade 902",
			"Remover unidade",
			[
				{ id: HIDRAULICA, name: "Hidráulica", applies: true },
				{ id: PINTURA, name: "Pintura", applies: true },
				{ id: PISCINA, name: "Piscina", applies: true },
			],
		],
		[
			"a common area with Pintura turned off",
			"Hall",
			"Ações da área comum Hall",
			"Remover área comum",
			[
				{ id: HIDRAULICA, name: "Hidráulica", applies: true },
				{ id: PINTURA, name: "Pintura", applies: false },
				{ id: PISCINA, name: "Piscina", applies: false },
			],
		],
	])(
		"brings %s back with the disciplines it read before",
		async (_label, name, menu, item, disciplines) => {
			const { ninth, several } = build();
			const removed = [...ninth.units, ...ninth.commonAreas].find(
				(each) => each.name === name,
			);
			const api = writableApi(obra(), several, {
				details: { [removed?.id ?? ""]: { disciplines } },
			});
			stubApi(signedIn, { api: api.handler });
			renderAt(pathOf(ninth.id));
			await pick(menu, item);

			await user.click(await screen.findByRole("button", { name: "Desfazer" }));

			await waitFor(() => expect(api.created).toHaveLength(1));
			expect(api.created[0]?.locations[0]?.disciplines).toEqual(
				disciplines.map(({ id, applies }) => ({ disciplineId: id, applies })),
			);
		},
	);

	test("brings an empty floor back without Hidráulica when it was turned off", async () => {
		const { tenth, towerA, several } = build();
		const api = writableApi(obra(), several, {
			details: {
				[tenth.id]: {
					position: 1,
					disciplines: [
						{ id: HIDRAULICA, name: "Hidráulica", applies: false },
						{ id: PINTURA, name: "Pintura", applies: false },
					],
				},
			},
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(tenth.id));
		await pick("Ações do andar", "Remover andar");

		await user.click(await screen.findByRole("button", { name: "Desfazer" }));

		await waitFor(() => expect(api.created).toHaveLength(1));
		expect(api.created[0]?.locations).toEqual([
			{
				id: tenth.id,
				parentId: towerA.id,
				type: "floor",
				name: "10º andar",
				position: 1,
				disciplines: [
					{ disciplineId: HIDRAULICA, applies: false },
					{ disciplineId: PINTURA, applies: false },
				],
			},
		]);
	});

	test("says the reservation ran out when the place was used before Desfazer (R1b)", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, {
			create: () => problem(409, NO_UNITS_LEFT, { requested: 1, available: 0 }),
		});
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações da unidade 904", "Remover unidade");

		await user.click(await screen.findByRole("button", { name: "Desfazer" }));

		expect(
			await screen.findByText(
				"Não foi possível trazer a unidade 904 de volta: a reserva da obra acabou.",
			),
		).toBeVisible();
		await waitFor(() => {
			expect(
				screen.queryByRole("button", { name: "Desfazer" }),
			).not.toBeInTheDocument();
		});
		expect(
			screen.queryByRole("button", { name: "Ações da unidade 904" }),
		).not.toBeInTheDocument();
	});

	test("asks to check the connection when Desfazer fails for any other reason", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { create: failure });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));
		await pick("Ações da unidade 904", "Remover unidade");

		await user.click(await screen.findByRole("button", { name: "Desfazer" }));

		expect(
			await screen.findByText(
				"Não foi possível trazer a unidade 904 de volta. Confira sua conexão e tente de novo.",
			),
		).toBeVisible();
	});

	test.each([
		[
			"a common area of the floor",
			"Ações da área comum Hall",
			"Remover área comum",
			"Área comum Hall excluída. A área comum volta para a reserva da obra.",
		],
	])("deletes %s at once", async (_label, menu, item, text) => {
		const { ninth, several } = build();
		const hall = nth(ninth.commonAreas, 0);
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick(menu, item);

		expect(await screen.findByText(text)).toBeVisible();
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeVisible();
		expect(api.removed).toEqual([hall.id]);
	});

	test("deletes a floor without children from its page and goes up to the tower, with Desfazer", async () => {
		const { tenth, towerA, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(tenth.id));

		await pick("Ações do andar", "Remover andar");

		expect(await screen.findByText("10º andar excluído.")).toBeVisible();
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeVisible();
		expect(
			await screen.findByRole("heading", { level: 1, name: "Torre A" }),
		).toBeInTheDocument();
		expect(api.removed).toEqual([tenth.id]);
		expect(towerA.floors).toHaveLength(1);
	});

	test("deletes a tower without floors from its page and goes up to the obra, with Desfazer", async () => {
		const { towerC, several } = build();
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		const { router } = renderAt(pathOf(towerC.id));

		await pick("Ações da torre", "Remover torre");

		expect(await screen.findByText("Torre C excluída.")).toBeVisible();
		expect(screen.getByRole("button", { name: "Desfazer" })).toBeVisible();
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(`/projects/${obra().id}`);
		});
	});

	test("deletes a unit from its own page and goes up to the floor", async () => {
		const { ninth, several } = build();
		const unit = nth(ninth.units, 0);
		const api = writableApi(obra(), several);
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(unit.id));

		await pick("Ações da unidade", "Remover unidade");

		expect(await screen.findByText("Unidade 901 excluída.")).toBeVisible();
		expect(
			await screen.findByRole("heading", { level: 1, name: "9º andar" }),
		).toBeInTheDocument();
	});

	test("gives the unit's place back to the obra's reservation", async () => {
		const { ninth, several } = build();
		const api = writableApi(obra(), several, { remaining: 5 });
		stubApi(signedIn, { api: api.handler });
		renderAt(pathOf(ninth.id));

		await pick("Ações da unidade 904", "Remover unidade");

		await waitFor(() => expect(api.state.units.remaining).toBe(6));
	});
});
