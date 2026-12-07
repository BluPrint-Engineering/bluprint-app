import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { floor, structureOf, tower } from "@/test/structureApi/builders";
import { renumberedUnitNames } from "./copyNames";
import { sourceOf } from "./duplicateFixtures";

describe("renumberedUnitNames", () => {
	test("lists the names a floor copy takes by its number", () => {
		const ninth = floor("9º andar", ["901", "Suíte"]);
		const structure = structureOf([tower("Torre A", [ninth])]);

		expect([
			...renumberedUnitNames(
				sourceOf(structure, "floor", ninth.id),
				"14º andar",
			),
		]).toEqual(["1401"]);
	});

	test("lists none for a floor without a number or a unit", () => {
		const terreo = floor("Térreo", ["Loja 1"]);
		const structure = structureOf([tower("Torre A", [terreo])]);
		const unit = nth(terreo.units, 0);

		expect(
			renumberedUnitNames(sourceOf(structure, "floor", terreo.id), "Mezanino")
				.size,
		).toBe(0);
		expect(
			renumberedUnitNames(sourceOf(structure, "unit", unit.id), "Loja 2").size,
		).toBe(0);
	});
});
