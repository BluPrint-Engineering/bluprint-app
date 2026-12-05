import type {
	DroppedRoom,
	LocationDetail,
	LocationDiscipline,
	LocationRef,
	Room,
	Structure,
	StructureCommonArea,
	StructureFloor,
	StructureTower,
	StructureUnit,
} from "@bluprint/shared";
import { nextId, typologyId } from "./ids";

export interface AreaSpec {
	name: string;
	typology?: string;
}

export function areaOf(spec: string | AreaSpec): StructureCommonArea {
	const { name, typology } = typeof spec === "string" ? { name: spec } : spec;
	return {
		id: nextId(),
		name,
		typology: typology ? { id: typologyId(typology), name: typology } : null,
	};
}

export interface UnitSpec {
	name: string;
	typology?: string;
	changes?: number;
}

export function unitOf(spec: string | UnitSpec): StructureUnit {
	const {
		name,
		typology,
		changes = 0,
	} = typeof spec === "string" ? { name: spec } : spec;
	return {
		id: nextId(),
		name,
		typology: typology ? { id: typologyId(typology), name: typology } : null,
		changes,
	};
}

export function room(
	name: string,
	options: { fromType?: boolean; renamed?: boolean } = {},
): Room {
	return {
		id: nextId(),
		name,
		typologyRoomId: options.fromType ? nextId() : null,
		renamed: options.renamed ?? false,
	};
}

export function droppedRoom(name: string): DroppedRoom {
	return { typologyRoomId: nextId(), name };
}

export function disciplineOf(name: string, applies = true): LocationDiscipline {
	return { id: nextId(), name, applies };
}

export function floor(
	name: string,
	units: (string | UnitSpec)[] = [],
	commonAreas: (string | AreaSpec)[] = [],
	position = 0,
): StructureFloor {
	return {
		id: nextId(),
		name,
		position,
		units: units.map(unitOf),
		commonAreas: commonAreas.map(areaOf),
	};
}

export function numberedFloors(
	from: number,
	to: number,
	unitsPerFloor: number,
): StructureFloor[] {
	return Array.from({ length: to - from + 1 }, (_, i) => {
		const number = from + i;
		return floor(
			`${number}º andar`,
			Array.from(
				{ length: unitsPerFloor },
				(_, unit) => `${number}${String(unit + 1).padStart(2, "0")}`,
			),
		);
	});
}

export function tower(
	name: string,
	floors: StructureFloor[] = [],
	commonAreas: (string | AreaSpec)[] = [],
): StructureTower {
	return {
		id: nextId(),
		name,
		floors: floors.map((one, index) =>
			one.position === 0 && index > 0 ? { ...one, position: index } : one,
		),
		commonAreas: commonAreas.map(areaOf),
	};
}

export function structureOf(
	towers: StructureTower[],
	commonAreas: (string | AreaSpec)[] = [],
): Structure {
	const floors = towers.flatMap((t) => t.floors);
	return {
		towers,
		commonAreas: commonAreas.map(areaOf),
		counts: {
			towers: towers.length,
			floors: floors.length,
			units: floors.reduce((sum, f) => sum + f.units.length, 0),
			commonAreas:
				commonAreas.length +
				towers.reduce(
					(sum, t) =>
						sum +
						t.commonAreas.length +
						t.floors.reduce((n, f) => n + f.commonAreas.length, 0),
					0,
				),
		},
	};
}

export const emptyStructure = structureOf([]);

export const ref = (
	type: LocationRef["type"],
	{ id, name }: { id: string; name: string },
): LocationRef => ({
	id,
	type,
	name,
});

export function locationIn(
	structure: Structure,
	locationId: string,
	details: Record<string, Partial<LocationDetail>> = {},
): LocationDetail | undefined {
	const at = (
		type: LocationRef["type"],
		node: { id: string; name: string },
		ancestors: LocationRef[],
		children: LocationRef[],
		own: Partial<LocationDetail> = {},
	): LocationDetail => ({
		...ref(type, node),
		position: 0,
		ancestors,
		children,
		typology: null,
		changes: 0,
		rooms: [],
		droppedRooms: [],
		disciplines: [],
		...own,
		...details[node.id],
	});

	const areaAt = (area: StructureCommonArea, ancestors: LocationRef[]) =>
		at("common_area", area, ancestors, [], { typology: area.typology });

	for (const area of structure.commonAreas) {
		if (area.id === locationId) return areaAt(area, []);
	}
	for (const t of structure.towers) {
		const towerRef = ref("tower", t);
		if (t.id === locationId) {
			return at(
				"tower",
				t,
				[],
				[
					...t.floors.map((f) => ref("floor", f)),
					...t.commonAreas.map((a) => ref("common_area", a)),
				],
			);
		}
		for (const a of t.commonAreas) {
			if (a.id === locationId) return areaAt(a, [towerRef]);
		}
		for (const f of t.floors) {
			const floorRef = ref("floor", f);
			if (f.id === locationId) {
				return at(
					"floor",
					f,
					[towerRef],
					[
						...f.units.map((u) => ref("unit", u)),
						...f.commonAreas.map((a) => ref("common_area", a)),
					],
				);
			}
			for (const u of f.units) {
				if (u.id === locationId) {
					return at("unit", u, [towerRef, floorRef], [], {
						typology: u.typology,
						changes: u.changes,
					});
				}
			}
			for (const a of f.commonAreas) {
				if (a.id === locationId) return areaAt(a, [towerRef, floorRef]);
			}
		}
	}
	return undefined;
}
