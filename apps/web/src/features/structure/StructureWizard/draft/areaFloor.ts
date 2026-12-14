import { sameLocationName } from "@bluprint/shared";
import { FLOOR_HALL } from "../plan/planAreas";
import { basementName, GROUND_FLOOR, GROUND_HALL } from "../plan/planNames";
import { type Numbering, towerFloors } from "./floorRanges";
import type { AreaFloor, TowerDraft, WizardDraft } from "./wizardDraftFormat";

export interface FloorChoice {
	floor: AreaFloor;
	label: string;
}

export function sameAreaFloor(left: AreaFloor, right: AreaFloor): boolean {
	switch (left.kind) {
		case "numbered":
			return right.kind === "numbered" && left.number === right.number;
		case "ground":
			return right.kind === "ground";
		case "basement":
			return right.kind === "basement" && left.depth === right.depth;
		default: {
			const unreachable: never = left;
			return unreachable;
		}
	}
}

export function areaFloorLabel(floor: AreaFloor, basements: number): string {
	switch (floor.kind) {
		case "numbered":
			return `${floor.number}º andar`;
		case "ground":
			return GROUND_FLOOR;
		case "basement":
			return basementName(floor.depth, basements);
		default: {
			const unreachable: never = floor;
			return unreachable;
		}
	}
}

export function towerFloorChoices(
	tower: TowerDraft,
	numbering: Numbering,
): FloorChoice[] {
	const numbers = [
		...new Set(
			(towerFloors(tower.ranges, numbering) ?? []).map(({ number }) => number),
		),
	].sort((left, right) => right - left);
	const numbered = numbers.map((number) => {
		const floor: AreaFloor = { kind: "numbered", number };
		return { floor, label: areaFloorLabel(floor, tower.basements) };
	});
	const ground: FloorChoice[] = tower.ground
		? [{ floor: { kind: "ground" }, label: GROUND_FLOOR }]
		: [];
	const basements = Array.from({ length: tower.basements }, (_, at) => {
		const floor: AreaFloor = { kind: "basement", depth: at + 1 };
		return { floor, label: areaFloorLabel(floor, tower.basements) };
	});
	return [...numbered, ...ground, ...basements];
}

export interface FloorAreaProblem {
	field: "name" | "floor";
	message: string;
}

function missingNumbered(
	tower: TowerDraft,
	numbering: Numbering,
	number: number,
): string | undefined {
	const numbers =
		towerFloors(tower.ranges, numbering)?.map(({ number: value }) => value) ??
		[];
	if (numbers.includes(number)) return undefined;
	const lowest = numbers[0];
	const highest = numbers.at(-1);
	if (lowest === undefined || highest === undefined) {
		return "Confira os andares da torre primeiro.";
	}
	return highest - lowest + 1 === numbers.length
		? `O andar precisa estar entre o ${lowest}º e o ${highest}º.`
		: `O ${number}º andar não está em nenhuma faixa da torre.`;
}

function reservedNames(tower: TowerDraft, floor: AreaFloor): string[] {
	if (floor.kind === "ground") return [GROUND_HALL];
	if (floor.kind === "basement") return [];
	return tower.hall ? [FLOOR_HALL] : [];
}

function missingFloor(
	tower: TowerDraft,
	numbering: Numbering,
	floor: AreaFloor,
): string | undefined {
	switch (floor.kind) {
		case "numbered":
			return missingNumbered(tower, numbering, floor.number);
		case "ground":
			return tower.ground ? undefined : "O Térreo não existe nesta torre.";
		case "basement":
			return floor.depth <= tower.basements
				? undefined
				: "Esse subsolo não existe nesta torre.";
		default: {
			const unreachable: never = floor;
			return unreachable;
		}
	}
}

export function floorAreaProblem(
	draft: WizardDraft,
	area: { tower: string; floor: AreaFloor; name: string },
	before: { tower: string; floor: AreaFloor; name: string }[],
): FloorAreaProblem | undefined {
	const tower = draft.towers.find((item) => item.key === area.tower);
	if (!tower) {
		return { field: "floor", message: "Confira os andares da torre primeiro." };
	}
	const missing = missingFloor(tower, draft.numbering, area.floor);
	if (missing) return { field: "floor", message: missing };
	const taken = [
		...reservedNames(tower, area.floor),
		...before
			.filter(
				(other) =>
					other.tower === area.tower && sameAreaFloor(other.floor, area.floor),
			)
			.map((other) => other.name),
	];
	if (taken.some((name) => sameLocationName(name, area.name))) {
		return {
			field: "name",
			message: "Esse andar já tem uma área comum com esse nome.",
		};
	}
	return undefined;
}
