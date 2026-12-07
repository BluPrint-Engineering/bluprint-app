import {
	createStructureSchema,
	MAX_ROOMS_PER_LOCATION,
	MAX_UNITS_PER_FLOOR,
	type SubtreeRooms,
} from "@bluprint/shared";
import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { buildDuplicate } from "./buildDuplicate";
import {
	noRooms,
	roomsOf,
	scene,
	sourceOf,
	uuidIds,
} from "./duplicateFixtures";

describe("a copy the API takes", () => {
	test("passes the units-per-floor limit when the floor already has more", () => {
		const crowded = floor(
			"Térreo",
			Array.from(
				{ length: MAX_UNITS_PER_FLOOR + 1 },
				(_, i) => `Loja ${i + 1}`,
			),
		);
		const structure = structureOf([tower("Torre A", [crowded])]);

		const request = buildDuplicate(
			sourceOf(structure, "floor", crowded.id),
			"Mezanino",
			noRooms,
			uuidIds(),
		);

		expect(createStructureSchema.safeParse(request).success).toBe(true);
		expect(
			createStructureSchema.safeParse({ ...request, copy: undefined }).success,
		).toBe(false);
	});

	test("passes the rooms-per-location limit when the unit already has more", () => {
		const { ninth, structure } = scene();
		const unit = nth(ninth.units, 2);
		const below: SubtreeRooms = {
			locations: [
				roomsOf(
					unit.id,
					Array.from({ length: MAX_ROOMS_PER_LOCATION + 1 }, (_, i) => ({
						id: `0190d000-0000-7000-8000-${String(i).padStart(12, "0")}`,
						name: `Sala ${i + 1}`,
						typologyRoomId: null,
						renamed: false,
					})),
				),
			],
		};

		const request = buildDuplicate(
			sourceOf(structure, "unit", unit.id),
			"905",
			below,
			uuidIds(),
		);

		expect(createStructureSchema.safeParse(request).success).toBe(true);
		expect(
			createStructureSchema.safeParse({ ...request, copy: undefined }).success,
		).toBe(false);
	});
});
