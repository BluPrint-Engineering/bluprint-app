import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { buildDuplicate } from "./buildDuplicate";
import { locationsCopied } from "./duplicate";
import { noRooms, scene, sourceOf, uuidIds } from "./duplicateFixtures";

describe("locationsCopied", () => {
	test("counts every location the copy sends", () => {
		const { ninth, towerA, structure } = scene();
		const unit = nth(ninth.units, 0);

		for (const source of [
			sourceOf(structure, "unit", unit.id),
			sourceOf(structure, "floor", ninth.id),
			sourceOf(structure, "tower", towerA.id),
		]) {
			expect(locationsCopied(source)).toBe(
				buildDuplicate(source, "Cópia", noRooms, uuidIds()).locations.length,
			);
		}
	});
});
