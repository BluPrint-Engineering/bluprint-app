import { describe, expect, test } from "vitest";
import { floor, tower } from "@/test/structureApi/builders";
import { withCobertura } from "./addFloorsFixtures";
import { describeTower } from "./towerNow";

describe("describeTower", () => {
	test("finds the highest numbered floor even when a renamed floor sits above it", () => {
		const now = describeTower(withCobertura());

		expect(now.numbered).toEqual([1, 2, 3]);
		expect(now.lastFloor?.name).toBe("3º andar");
		expect(now.floors).toBe(5);
	});

	test("starts from nothing on a tower without floors", () => {
		const now = describeTower(tower("Torre A"));

		expect(now).toMatchObject({ floors: 0, numbered: [] });
		expect(now.lastFloor).toBeUndefined();
	});

	test("reads the lettered numbering from the units", () => {
		expect(
			describeTower(tower("Torre A", [floor("1º andar", ["1A", "1B"])]))
				.lettered,
		).toBe(true);
		expect(describeTower(withCobertura()).lettered).toBe(false);
	});
});
