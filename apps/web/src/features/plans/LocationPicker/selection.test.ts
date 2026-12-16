import type { StructureFloor, StructureTower } from "@bluprint/shared";
import { describe, expect, it } from "vitest";
import {
	allMarked,
	fixedOriginName,
	floorUnitIds,
	originTower,
	stackLabel,
	stackUnitIds,
	toggleIds,
} from "./selection";

const unit = (name: string) => ({
	id: `u-${name}`,
	name,
	typology: null,
	changes: [],
});

const floor = (name: string, units: string[], areas: string[] = []) =>
	({
		id: `f-${name}`,
		name,
		position: 0,
		units: units.map(unit),
		commonAreas: areas.map((area) => ({
			id: `a-${area}`,
			name: area,
			typology: null,
		})),
	}) as unknown as StructureFloor;

const tower: StructureTower = {
	id: "t1",
	name: "Torre A",
	floors: [
		floor("1º andar", ["101", "102", "103"]),
		floor("2º andar", ["201", "202"], ["Hall"]),
		floor("Cobertura", ["C1", "C2", "C3", "C4"]),
	],
	commonAreas: [{ id: "a-Fundos", name: "Fundos", typology: null }],
};

describe("toggleIds", () => {
	it("marks a stack that is half marked, then unmarks it on the next tap", () => {
		const ids = stackUnitIds(tower, 1);
		const half = new Set(["u-202"]);

		const marked = toggleIds(half, ids);
		expect([...marked].sort()).toEqual(["u-102", "u-202", "u-C2"]);
		expect(allMarked(ids, marked)).toBe(true);

		expect(toggleIds(marked, ids).size).toBe(0);
	});

	it("keeps units outside the group when it unmarks one floor", () => {
		const second = floorUnitIds(tower.floors[1] as StructureFloor);
		const next = toggleIds(new Set(["u-201", "u-202", "u-101"]), second);

		expect([...next]).toEqual(["u-101"]);
	});
});

describe("allMarked", () => {
	it("is true only when every id is marked", () => {
		const ids = ["u-101", "u-102"];

		expect(allMarked(ids, new Set())).toBe(false);
		expect(allMarked(ids, new Set(["u-101"]))).toBe(false);
		expect(allMarked(ids, new Set(ids))).toBe(true);
	});

	it("is false for a floor with no units", () => {
		expect(allMarked([], new Set(["u-101"]))).toBe(false);
	});
});

describe("stacks on floors of different sizes", () => {
	it("takes only the floors that have the unit at that position", () => {
		expect(stackUnitIds(tower, 2)).toEqual(["u-103", "u-C3"]);
		expect(stackUnitIds(tower, 3)).toEqual(["u-C4"]);
	});

	it("names a final without its floor number, and keeps other names whole", () => {
		expect(stackLabel(tower, 0)).toBe("01");
		expect(stackLabel(tower, 3)).toBe("C4");
	});
});

describe("origin", () => {
	it("finds the tower of a unit, a floor and a common area", () => {
		for (const origin of ["u-202", "f-2º andar", "a-Hall", "a-Fundos"]) {
			expect(originTower([tower], origin)?.id).toBe("t1");
		}
		expect(originTower([tower], "nowhere")).toBeUndefined();
	});

	it("names a fixed origin only when it is not a unit", () => {
		expect(fixedOriginName([tower], [], "f-2º andar")).toBe("2º andar");
		expect(fixedOriginName([tower], [], "a-Hall")).toBe("Hall");
		expect(
			fixedOriginName([tower], [{ id: "p1", name: "Garagem" }], "p1"),
		).toBe("Garagem");
		expect(fixedOriginName([tower], [], "u-202")).toBeUndefined();
	});
});
