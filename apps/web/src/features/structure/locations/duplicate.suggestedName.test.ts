import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { suggestedCopyName } from "./duplicate";
import { scene, sourceOf } from "./duplicateFixtures";

describe("suggestedCopyName", () => {
	test("takes the next letter for a tower", () => {
		const { towerA, structure } = scene();

		expect(
			suggestedCopyName(sourceOf(structure, "tower", towerA.id), structure),
		).toBe("Torre C");
	});

	test("takes the floor above the top one for a floor, whichever floor is copied", () => {
		const { ninth, structure } = scene();

		expect(
			suggestedCopyName(sourceOf(structure, "floor", ninth.id), structure),
		).toBe("11º andar");
	});

	test("leaves the name empty when the tower has no numbered floor", () => {
		const ground = floor("Térreo", [], ["Hall"]);
		const structure = structureOf([tower("Torre A", [ground])]);

		expect(
			suggestedCopyName(sourceOf(structure, "floor", ground.id), structure),
		).toBe("");
	});

	test("takes the next number on the floor for a unit", () => {
		const { ninth, structure } = scene();
		const first = nth(ninth.units, 0);

		expect(
			suggestedCopyName(sourceOf(structure, "unit", first.id), structure),
		).toBe("905");
	});
});
