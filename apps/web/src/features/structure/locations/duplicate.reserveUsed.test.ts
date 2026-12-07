import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { reserveUsedByCopy } from "./duplicate";
import { scene, sourceOf } from "./duplicateFixtures";

describe("reserveUsedByCopy", () => {
	test("counts the units and common areas the copy creates", () => {
		const { ninth, towerA, structure } = scene();
		const unit = nth(ninth.units, 0);

		expect(reserveUsedByCopy(sourceOf(structure, "unit", unit.id))).toBe(1);
		expect(reserveUsedByCopy(sourceOf(structure, "floor", ninth.id))).toBe(6);
		expect(reserveUsedByCopy(sourceOf(structure, "tower", towerA.id))).toBe(9);
	});
});
