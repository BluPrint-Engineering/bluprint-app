import {
	type CreateStructureRequest,
	comparableLocationName,
	type NewLocation,
	type StructureCommonArea,
	type StructureFloor,
	type StructureTower,
	type StructureUnit,
	type SubtreeRooms,
} from "@bluprint/shared";
import type { DuplicateSource } from "../duplicate";
import { copiedUnitName, floorNumbers } from "./copyNames";

type IdFor = (key: string) => string;

function copiedContent(below: SubtreeRooms, idFor: IdFor) {
	const roomsOf = new Map(below.locations.map((entry) => [entry.id, entry]));

	const disciplines = (sourceId: string) => {
		const found = roomsOf.get(sourceId)?.disciplines ?? [];
		return found.length > 0 ? { disciplines: found } : {};
	};

	const rooms = (sourceId: string) => {
		const found = roomsOf.get(sourceId);
		if (!found) return {};
		return {
			rooms: found.rooms.map((room) => ({
				id: idFor(`room:${room.id}`),
				name: room.name,
				...(room.typologyRoomId !== null && {
					typologyRoomId: room.typologyRoomId,
				}),
				...(room.renamed && { renamed: true }),
			})),
			...(found.droppedRooms.length > 0 && {
				droppedRooms: found.droppedRooms.map((room) => room.typologyRoomId),
			}),
		};
	};

	return { disciplines, rooms };
}

function copier(below: SubtreeRooms, idFor: IdFor) {
	const { disciplines, rooms } = copiedContent(below, idFor);
	const locations: NewLocation[] = [];

	const addUnit = (
		unit: StructureUnit,
		parentId: string,
		unitName: string,
		position?: number,
	) => {
		locations.push({
			id: idFor(`location:${unit.id}`),
			parentId,
			type: "unit",
			name: unitName,
			...(position !== undefined && { position }),
			...(unit.typology && { typologyId: unit.typology.id }),
			...rooms(unit.id),
			...disciplines(unit.id),
		});
	};

	const addArea = (
		area: StructureCommonArea,
		parentId: string,
		position: number,
	) => {
		locations.push({
			id: idFor(`location:${area.id}`),
			parentId,
			type: "common_area",
			name: area.name,
			position,
			...(area.typology && { typologyId: area.typology.id }),
			...rooms(area.id),
			...disciplines(area.id),
		});
	};

	const addFloor = (
		floor: StructureFloor,
		parentId: string,
		floorName: string,
		position: number | undefined,
		unitName: (name: string) => string,
	) => {
		const id = idFor(`location:${floor.id}`);
		locations.push({
			id,
			parentId,
			type: "floor",
			name: floorName,
			...(position !== undefined && { position }),
			...disciplines(floor.id),
		});
		floor.units.forEach((unit, at) => {
			addUnit(unit, id, unitName(unit.name), at);
		});
		floor.commonAreas.forEach((area, at) => {
			addArea(area, id, floor.units.length + at);
		});
	};

	const addTower = (tower: StructureTower, name: string) => {
		const id = idFor(`location:${tower.id}`);
		locations.push({
			id,
			parentId: null,
			type: "tower",
			name,
			...disciplines(tower.id),
		});
		tower.floors.forEach((floor, at) => {
			addFloor(floor, id, floor.name, at, (unitName) => unitName);
		});
		tower.commonAreas.forEach((area, at) => {
			addArea(area, id, tower.floors.length + at);
		});
	};

	return { locations, addUnit, addFloor, addTower };
}

export function buildDuplicate(
	source: DuplicateSource,
	name: string,
	below: SubtreeRooms,
	idFor: IdFor,
): CreateStructureRequest {
	const copy = copier(below, idFor);

	switch (source.type) {
		case "unit": {
			const { floor, unit } = source;
			copy.addUnit(unit, floor.id, name);
			break;
		}
		case "floor": {
			const { tower, floor } = source;
			const { from, to } = floorNumbers(tower, floor, name);
			const taken = new Set(
				tower.floors.flatMap((each) =>
					each.units.map((unit) => comparableLocationName(unit.name)),
				),
			);
			copy.addFloor(floor, tower.id, name, undefined, (unitName) => {
				const copied = copiedUnitName(unitName, from, to, taken);
				taken.add(comparableLocationName(copied));
				return copied;
			});
			break;
		}
		case "tower":
			copy.addTower(source.tower, name);
			break;
	}

	return { typologies: [], locations: copy.locations, copy: true };
}
