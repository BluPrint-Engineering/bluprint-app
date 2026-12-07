import type { Structure, SubtreeRooms } from "@bluprint/shared";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { type DuplicateSource, findDuplicateSource } from "./duplicate";

export const plain = (text: string) => text.replaceAll(" ", " ");

export function sequentialIds() {
	const issued = new Map<string, string>();
	return (key: string) => {
		let id = issued.get(key);
		if (!id) {
			id = `new-${issued.size + 1}`;
			issued.set(key, id);
		}
		return id;
	};
}

export function uuidIds() {
	const issued = new Map<string, string>();
	return (key: string) => {
		let id = issued.get(key);
		if (!id) {
			id = `0190e000-0000-7000-8000-${String(issued.size + 1).padStart(12, "0")}`;
			issued.set(key, id);
		}
		return id;
	};
}

export const noRooms: SubtreeRooms = { locations: [] };

export function sourceOf(
	structure: Structure,
	type: DuplicateSource["type"],
	id: string,
): DuplicateSource {
	const found = findDuplicateSource(structure, type, id);
	if (!found) throw new Error(`no ${type} ${id}`);
	return found;
}

export function scene() {
	const ninth = floor(
		"9º andar",
		[
			{ name: "901", typology: "Tipologia A", changes: 3 },
			{ name: "902", typology: "Tipologia B" },
			"903",
			"904",
		],
		["Hall", "Terraço"],
	);
	const tenth = floor("10º andar", ["1001", "1002"]);
	const towerA = tower("Torre A", [ninth, tenth], ["Salão de festas"]);
	const towerB = tower("Torre B", [floor("1º andar", ["101A", "101B"])]);
	return {
		ninth,
		tenth,
		towerA,
		towerB,
		structure: structureOf([towerA, towerB], ["Guarita"]),
	};
}

export const roomsOf = (
	id: string,
	rooms: SubtreeRooms["locations"][number]["rooms"],
	droppedRooms: SubtreeRooms["locations"][number]["droppedRooms"] = [],
): SubtreeRooms["locations"][number] => ({
	id,
	rooms,
	droppedRooms,
	disciplines: [],
});

export const PINTURA = "0190c000-0000-7000-8000-000000000001";

export const PISCINA = "0190c000-0000-7000-8000-000000000002";

export const HIDRAULICA = "0190c000-0000-7000-8000-000000000003";

export const exceptionsOf = (
	id: string,
	disciplines: SubtreeRooms["locations"][number]["disciplines"],
): SubtreeRooms["locations"][number] => ({
	id,
	rooms: [],
	droppedRooms: [],
	disciplines,
});
