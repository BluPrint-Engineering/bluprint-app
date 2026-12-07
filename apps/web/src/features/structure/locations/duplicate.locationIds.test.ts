import { describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import { locationIdsCopied } from "./duplicate";
import { scene, sourceOf } from "./duplicateFixtures";

describe("locationIdsCopied", () => {
	test("lists the source with every floor, unit and common area below it", () => {
		const { ninth, tenth, towerA, structure } = scene();
		const [u901, u902, u903, u904] = ninth.units;
		const [hall, terraco] = ninth.commonAreas;
		const [u1001, u1002] = tenth.units;
		const [salao] = towerA.commonAreas;

		expect(locationIdsCopied(sourceOf(structure, "tower", towerA.id))).toEqual([
			towerA.id,
			ninth.id,
			u901?.id,
			u902?.id,
			u903?.id,
			u904?.id,
			hall?.id,
			terraco?.id,
			tenth.id,
			u1001?.id,
			u1002?.id,
			salao?.id,
		]);
		expect(locationIdsCopied(sourceOf(structure, "floor", tenth.id))).toEqual([
			tenth.id,
			u1001?.id,
			u1002?.id,
		]);
		expect(
			locationIdsCopied(sourceOf(structure, "unit", nth(ninth.units, 2).id)),
		).toEqual([u903?.id]);
	});
});
