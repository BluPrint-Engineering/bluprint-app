import type { SubtreeRooms } from "@bluprint/shared";
import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { buildDuplicate } from "./buildDuplicate";
import {
	exceptionsOf,
	HIDRAULICA,
	noRooms,
	PINTURA,
	PISCINA,
	roomsOf,
	scene,
	sequentialIds,
	sourceOf,
} from "./duplicateFixtures";

describe("buildDuplicate of a tower", () => {
	test("copies every floor, unit and common area under the next tower", () => {
		const { towerA, structure } = scene();

		const { locations } = buildDuplicate(
			sourceOf(structure, "tower", towerA.id),
			"Torre C",
			noRooms,
			sequentialIds(),
		);

		expect(locations[0]).toEqual({
			id: "new-1",
			parentId: null,
			type: "tower",
			name: "Torre C",
		});
		expect(
			locations
				.slice(1)
				.map(({ type, name, parentId }) => [type, name, parentId]),
		).toEqual([
			["floor", "9º andar", "new-1"],
			["unit", "901", "new-2"],
			["unit", "902", "new-2"],
			["unit", "903", "new-2"],
			["unit", "904", "new-2"],
			["common_area", "Hall", "new-2"],
			["common_area", "Terraço", "new-2"],
			["floor", "10º andar", "new-1"],
			["unit", "1001", "new-9"],
			["unit", "1002", "new-9"],
			["common_area", "Salão de festas", "new-1"],
		]);
	});

	test("keeps the typology and the changes of a Salão of the tower that follows one", () => {
		const towerA = tower(
			"Torre A",
			[floor("1º andar", ["101"])],
			[{ name: "Salão de festas", typology: "Salão de festas" }],
		);
		const salao = nth(towerA.commonAreas, 0);
		const below: SubtreeRooms = {
			locations: [
				roomsOf(
					salao.id,
					[
						{
							id: "r1",
							name: "Dança",
							typologyRoomId: "type-pista",
							renamed: true,
						},
						{ id: "r2", name: "Palco", typologyRoomId: null, renamed: false },
					],
					[{ typologyRoomId: "type-copa", name: "Copa" }],
				),
			],
		};

		const { locations } = buildDuplicate(
			sourceOf(structureOf([towerA]), "tower", towerA.id),
			"Torre B",
			below,
			sequentialIds(),
		);

		expect(locations.find(({ name }) => name === "Salão de festas")).toEqual({
			id: "new-4",
			parentId: "new-1",
			type: "common_area",
			name: "Salão de festas",
			position: 1,
			typologyId: salao.typology?.id,
			rooms: [
				{
					id: "new-5",
					name: "Dança",
					typologyRoomId: "type-pista",
					renamed: true,
				},
				{ id: "new-6", name: "Palco" },
			],
			droppedRooms: ["type-copa"],
		});
	});

	test("keeps the order of floors, units and areas as positions", () => {
		const { towerA, structure } = scene();

		const { locations } = buildDuplicate(
			sourceOf(structure, "tower", towerA.id),
			"Torre C",
			noRooms,
			sequentialIds(),
		);

		expect(
			locations
				.filter(({ parentId }) => parentId === "new-1")
				.map(({ name, position }) => [name, position]),
		).toEqual([
			["9º andar", 0],
			["10º andar", 1],
			["Salão de festas", 2],
		]);
	});

	test("asks the same ids again on a retry", () => {
		const { towerA, structure } = scene();
		const idFor = sequentialIds();
		const source = sourceOf(structure, "tower", towerA.id);

		const first = buildDuplicate(source, "Torre C", noRooms, idFor);
		const again = buildDuplicate(source, "Torre D", noRooms, idFor);

		expect(again.locations.map(({ id }) => id)).toEqual(
			first.locations.map(({ id }) => id),
		);
	});

	test("gives the tower, each floor and each location the disciplines of its original", () => {
		const { ninth, tenth, towerA, structure } = scene();
		const u1001 = nth(tenth.units, 0);
		const salao = nth(towerA.commonAreas, 0);
		const below: SubtreeRooms = {
			locations: [
				exceptionsOf(towerA.id, [{ disciplineId: PISCINA, applies: true }]),
				exceptionsOf(ninth.id, [{ disciplineId: HIDRAULICA, applies: false }]),
				exceptionsOf(u1001.id, [{ disciplineId: PINTURA, applies: false }]),
				exceptionsOf(salao.id, [{ disciplineId: PISCINA, applies: true }]),
			],
		};

		const { locations } = buildDuplicate(
			sourceOf(structure, "tower", towerA.id),
			"Torre C",
			below,
			sequentialIds(),
		);

		expect(
			locations.flatMap(({ name, disciplines }) =>
				disciplines ? [[name, disciplines]] : [],
			),
		).toEqual([
			["Torre C", [{ disciplineId: PISCINA, applies: true }]],
			["9º andar", [{ disciplineId: HIDRAULICA, applies: false }]],
			["1001", [{ disciplineId: PINTURA, applies: false }]],
			["Salão de festas", [{ disciplineId: PISCINA, applies: true }]],
		]);
	});

	test("never carries pins, plans or unit data, only the structure", () => {
		const { towerA, structure } = scene();

		const { locations } = buildDuplicate(
			sourceOf(structure, "tower", towerA.id),
			"Torre C",
			noRooms,
			sequentialIds(),
		);

		const keys = new Set(locations.flatMap((entry) => Object.keys(entry)));
		expect([...keys].sort()).toEqual(
			["id", "name", "parentId", "position", "type", "typologyId"].sort(),
		);
	});
});
