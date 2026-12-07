import type { SubtreeRooms } from "@bluprint/shared";
import { describe, expect, test } from "vitest";
import { assertCopyMatches, StaleCopyError } from "./duplicate";
import { roomsOf, scene, sourceOf } from "./duplicateFixtures";

describe("assertCopyMatches", () => {
	const blank = (ids: string[]): SubtreeRooms => ({
		locations: ids.map((id) => roomsOf(id, [])),
	});

	const ninthHolders = (ninth: ReturnType<typeof scene>["ninth"]) => [
		ninth.id,
		...ninth.units.map(({ id }) => id),
		...ninth.commonAreas.map(({ id }) => id),
	];

	test("lets through what was read for exactly the floor, units and areas of the copy, in any order", () => {
		const { ninth, structure } = scene();
		const source = sourceOf(structure, "floor", ninth.id);

		expect(() =>
			assertCopyMatches(source, blank(ninthHolders(ninth).reverse())),
		).not.toThrow();
	});

	test("refuses what was read for a location missing from the cache, or without one it has", () => {
		const { ninth, structure } = scene();
		const source = sourceOf(structure, "floor", ninth.id);
		const ids = ninthHolders(ninth);

		expect(() => assertCopyMatches(source, blank(ids.slice(1)))).toThrow(
			StaleCopyError,
		);
		expect(() =>
			assertCopyMatches(
				source,
				blank([...ids, "0190f000-0000-7000-8000-000000000001"]),
			),
		).toThrow(StaleCopyError);
	});
});
