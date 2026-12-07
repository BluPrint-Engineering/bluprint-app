import type { SubtreeRooms } from "@bluprint/shared";
import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { buildDuplicate } from "./buildDuplicate";
import {
	exceptionsOf,
	noRooms,
	PINTURA,
	PISCINA,
	roomsOf,
	scene,
	sequentialIds,
	sourceOf,
} from "./duplicateFixtures";

describe("buildDuplicate of a unit", () => {
	test("hangs the next unit under the same floor at the end of its children", () => {
		const { ninth, structure } = scene();
		const unit = nth(ninth.units, 0);

		const request = buildDuplicate(
			sourceOf(structure, "unit", unit.id),
			"905",
			noRooms,
			sequentialIds(),
		);

		expect(request.typologies).toEqual([]);
		expect(request.locations).toEqual([
			{
				id: "new-1",
				parentId: ninth.id,
				type: "unit",
				name: "905",
				typologyId: unit.typology?.id,
			},
		]);
	});

	test("keeps the rooms, the renamed one and the dropped ones, with new ids", () => {
		const { ninth, structure } = scene();
		const unit = nth(ninth.units, 0);
		const below: SubtreeRooms = {
			locations: [
				roomsOf(
					unit.id,
					[
						{
							id: "r1",
							name: "Sala de estar",
							typologyRoomId: "t1",
							renamed: true,
						},
						{ id: "r2", name: "Cozinha", typologyRoomId: "t2", renamed: false },
						{ id: "r3", name: "Varanda", typologyRoomId: null, renamed: false },
					],
					[{ typologyRoomId: "t3", name: "Lavanderia" }],
				),
			],
		};

		const [copy] = buildDuplicate(
			sourceOf(structure, "unit", unit.id),
			"905",
			below,
			sequentialIds(),
		).locations;

		expect(copy?.rooms).toEqual([
			{
				id: "new-2",
				name: "Sala de estar",
				typologyRoomId: "t1",
				renamed: true,
			},
			{ id: "new-3", name: "Cozinha", typologyRoomId: "t2" },
			{ id: "new-4", name: "Varanda" },
		]);
		expect(copy?.droppedRooms).toEqual(["t3"]);
	});

	test("sends no rooms for a unit the rooms read did not list, so it is born with its type's", () => {
		const { ninth, structure } = scene();
		const unit = nth(ninth.units, 1);

		const [copy] = buildDuplicate(
			sourceOf(structure, "unit", unit.id),
			"905",
			noRooms,
			sequentialIds(),
		).locations;

		expect(copy).not.toHaveProperty("rooms");
		expect(copy).not.toHaveProperty("droppedRooms");
	});

	test("keeps the disciplines the unit turned off and on", () => {
		const { ninth, structure } = scene();
		const unit = nth(ninth.units, 0);
		const below: SubtreeRooms = {
			locations: [
				exceptionsOf(unit.id, [
					{ disciplineId: PINTURA, applies: false },
					{ disciplineId: PISCINA, applies: true },
				]),
			],
		};

		const [copy] = buildDuplicate(
			sourceOf(structure, "unit", unit.id),
			"905",
			below,
			sequentialIds(),
		).locations;

		expect(copy).toEqual({
			id: "new-1",
			parentId: ninth.id,
			type: "unit",
			name: "905",
			typologyId: unit.typology?.id,
			rooms: [],
			disciplines: [
				{ disciplineId: PINTURA, applies: false },
				{ disciplineId: PISCINA, applies: true },
			],
		});
	});

	test("leaves the typology out for a unit without one", () => {
		const { ninth, structure } = scene();
		const unit = nth(ninth.units, 2);

		const [copy] = buildDuplicate(
			sourceOf(structure, "unit", unit.id),
			"905",
			noRooms,
			sequentialIds(),
		).locations;

		expect(copy).not.toHaveProperty("typologyId");
	});
});
