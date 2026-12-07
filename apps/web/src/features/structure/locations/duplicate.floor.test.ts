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

describe("buildDuplicate of a floor", () => {
	test("puts a new floor on top of the tower with the units renumbered and the areas kept", () => {
		const { ninth, towerA, structure } = scene();

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", ninth.id),
			"11º andar",
			noRooms,
			sequentialIds(),
		);

		expect(
			locations.map(({ type, name, parentId, position }) => [
				type,
				name,
				parentId,
				position,
			]),
		).toEqual([
			["floor", "11º andar", towerA.id, undefined],
			["unit", "1101", "new-1", 0],
			["unit", "1102", "new-1", 1],
			["unit", "1103", "new-1", 2],
			["unit", "1104", "new-1", 3],
			["common_area", "Hall", "new-1", 4],
			["common_area", "Terraço", "new-1", 5],
		]);
	});

	test("keeps the typologies and the changes of each unit", () => {
		const { ninth, structure } = scene();
		const [first, second] = ninth.units;
		const below: SubtreeRooms = {
			locations: [
				roomsOf(first?.id ?? "", [
					{ id: "r1", name: "Varanda", typologyRoomId: null, renamed: false },
				]),
			],
		};

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", ninth.id),
			"11º andar",
			below,
			sequentialIds(),
		);

		expect(locations[1]).toMatchObject({
			typologyId: first?.typology?.id,
			rooms: [{ name: "Varanda" }],
		});
		expect(locations[2]?.typologyId).toBe(second?.typology?.id);
	});

	test("copies the rooms of a common area", () => {
		const { ninth, structure } = scene();
		const hall = nth(ninth.commonAreas, 0);
		const below: SubtreeRooms = {
			locations: [
				roomsOf(hall.id, [
					{ id: "r1", name: "Depósito", typologyRoomId: null, renamed: false },
				]),
			],
		};

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", ninth.id),
			"11º andar",
			below,
			sequentialIds(),
		);

		expect(locations.find(({ name }) => name === "Hall")?.rooms).toEqual([
			{ id: "new-7", name: "Depósito" },
		]);
	});

	test("keeps the typology and the changes of a Hall that follows one", () => {
		const hallFloor = floor(
			"2º andar",
			["201"],
			[{ name: "Hall", typology: "Hall padrão" }, "Depósito"],
		);
		const towerA = tower("Torre A", [hallFloor]);
		const hall = nth(hallFloor.commonAreas, 0);
		const below: SubtreeRooms = {
			locations: [
				roomsOf(
					hall.id,
					[
						{
							id: "r1",
							name: "Corredor",
							typologyRoomId: "type-circulacao",
							renamed: true,
						},
						{
							id: "r2",
							name: "Escada",
							typologyRoomId: "type-escada",
							renamed: false,
						},
						{ id: "r3", name: "Lixeira", typologyRoomId: null, renamed: false },
					],
					[{ typologyRoomId: "type-elevadores", name: "Elevadores" }],
				),
			],
		};

		const { locations } = buildDuplicate(
			sourceOf(structureOf([towerA]), "floor", hallFloor.id),
			"3º andar",
			below,
			sequentialIds(),
		);

		expect(locations.find(({ name }) => name === "Hall")).toEqual({
			id: "new-3",
			parentId: "new-1",
			type: "common_area",
			name: "Hall",
			position: 1,
			typologyId: hall.typology?.id,
			rooms: [
				{
					id: "new-4",
					name: "Corredor",
					typologyRoomId: "type-circulacao",
					renamed: true,
				},
				{ id: "new-5", name: "Escada", typologyRoomId: "type-escada" },
				{ id: "new-6", name: "Lixeira" },
			],
			droppedRooms: ["type-elevadores"],
		});
		expect(
			locations.find(({ name }) => name === "Depósito"),
		).not.toHaveProperty("typologyId");
	});

	test("gives the new floor the floor's disciplines and each unit and area its original's", () => {
		const { ninth, structure } = scene();
		const [u901, u902] = ninth.units;
		const hall = nth(ninth.commonAreas, 0);
		const below: SubtreeRooms = {
			locations: [
				exceptionsOf(ninth.id, [{ disciplineId: HIDRAULICA, applies: false }]),
				exceptionsOf(u901?.id ?? "", [
					{ disciplineId: PISCINA, applies: true },
				]),
				exceptionsOf(u902?.id ?? "", []),
				exceptionsOf(hall.id, [{ disciplineId: PINTURA, applies: false }]),
			],
		};

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", ninth.id),
			"11º andar",
			below,
			sequentialIds(),
		);

		expect(
			locations.map(({ name, disciplines }) => [name, disciplines]),
		).toEqual([
			["11º andar", [{ disciplineId: HIDRAULICA, applies: false }]],
			["1101", [{ disciplineId: PISCINA, applies: true }]],
			["1102", undefined],
			["1103", undefined],
			["1104", undefined],
			["Hall", [{ disciplineId: PINTURA, applies: false }]],
			["Terraço", undefined],
		]);
	});

	test("turns no floor read with the rest into a room or an extra location", () => {
		const { ninth, towerA, structure } = scene();
		const below: SubtreeRooms = {
			locations: [exceptionsOf(ninth.id, [])],
		};

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", ninth.id),
			"11º andar",
			below,
			sequentialIds(),
		);

		expect(locations).toHaveLength(7);
		expect(locations[0]).toEqual({
			id: "new-1",
			parentId: towerA.id,
			type: "floor",
			name: "11º andar",
		});
	});

	test("renumbers by the next floor when the name has no number", () => {
		const { ninth, structure } = scene();

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", ninth.id),
			"Cobertura",
			noRooms,
			sequentialIds(),
		);

		expect(
			locations.filter(({ type }) => type === "unit").map(({ name }) => name),
		).toEqual(["1101", "1102", "1103", "1104"]);
	});

	test("marks the units as copies when the source floor has no number", () => {
		const cobertura = floor("Cobertura", ["C1", "C2"]);
		const structure = structureOf([
			tower("Torre A", [floor("1º andar", ["101"]), cobertura]),
		]);

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", cobertura.id),
			"2º andar",
			noRooms,
			sequentialIds(),
		);

		expect(
			locations.filter(({ type }) => type === "unit").map(({ name }) => name),
		).toEqual(["C1 cópia 1", "C2 cópia 1"]);
	});

	test("numbers the units of a second copy past the first one's", () => {
		const terreo = floor("Térreo", ["Loja 1", "Loja 2"]);
		const first = floor("Térreo 2", ["Loja 1 cópia 1", "Loja 2 cópia 1"]);
		const structure = structureOf([tower("Torre A", [terreo, first])]);

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", terreo.id),
			"Térreo 3",
			noRooms,
			sequentialIds(),
		);

		expect(
			locations.filter(({ type }) => type === "unit").map(({ name }) => name),
		).toEqual(["Loja 1 cópia 2", "Loja 2 cópia 2"]);
	});

	test("gives two units of one copy different copy names", () => {
		const sameStart = "Loja de esquina com vitrine para a Rua das Palmeiras";
		const terreo = floor("Térreo", [`${sameStart} Norte`, `${sameStart} Sul`]);
		const structure = structureOf([tower("Torre A", [terreo])]);

		const { locations } = buildDuplicate(
			sourceOf(structure, "floor", terreo.id),
			"Mezanino",
			noRooms,
			sequentialIds(),
		);

		expect(
			locations.filter(({ type }) => type === "unit").map(({ name }) => name),
		).toEqual([`${sameStart} cópia 1`, `${sameStart} cópia 2`]);
	});
});
