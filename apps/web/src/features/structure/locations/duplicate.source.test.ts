import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { findDuplicateSource } from "./duplicate";
import { scene } from "./duplicateFixtures";

describe("findDuplicateSource", () => {
	test("finds a tower, a floor and a unit with the tower they sit in", () => {
		const { ninth, towerA, structure } = scene();
		const unit = nth(ninth.units, 2);

		expect(findDuplicateSource(structure, "tower", towerA.id)).toEqual({
			type: "tower",
			tower: towerA,
		});
		expect(findDuplicateSource(structure, "floor", ninth.id)).toEqual({
			type: "floor",
			tower: towerA,
			floor: ninth,
		});
		expect(findDuplicateSource(structure, "unit", unit.id)).toEqual({
			type: "unit",
			tower: towerA,
			floor: ninth,
			unit,
		});
	});

	test("finds nothing for an id of another kind or one that is gone", () => {
		const { ninth, structure } = scene();

		expect(findDuplicateSource(structure, "tower", ninth.id)).toBeUndefined();
		expect(findDuplicateSource(structure, "unit", "gone")).toBeUndefined();
	});
});
