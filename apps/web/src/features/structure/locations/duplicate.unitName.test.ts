import { LOCATION_NAME_MAX_LENGTH } from "@bluprint/shared";
import { describe, expect, test } from "vitest";
import { copiedUnitName } from "./copyNames";

describe("copiedUnitName", () => {
	const none = new Set<string>();

	test.each([
		["901", 9, 13, "1301"],
		["9A", 9, 13, "13A"],
		["1201", 12, 13, "1301"],
		["101", 1, 10, "1001"],
	])(
		"renumbers %s from floor %i to floor %i as %s",
		(name, from, to, expected) => {
			expect(copiedUnitName(name, from, to, none)).toBe(expected);
		},
	);

	test("renumbers even when the renumbered name is taken", () => {
		expect(copiedUnitName("901", 9, 14, new Set(["1401"]))).toBe("1401");
	});

	test.each([
		["a name that does not start with the floor number", "Suíte", 9, 13],
		["a floor without a number", "901", undefined, 13],
		["a copy without a number", "901", 9, undefined],
	])("numbers %s as its first copy", (_label, name, from, to) => {
		expect(copiedUnitName(name, from, to, none)).toBe(`${name} cópia 1`);
	});

	test("takes the lowest copy number free in the tower, ignoring case and spaces", () => {
		const taken = new Set(["loja 1 cópia 1", "loja 1 cópia 3"]);

		expect(copiedUnitName("Loja  1", undefined, undefined, taken)).toBe(
			"Loja  1 cópia 2",
		);
	});

	test("shortens a long name and keeps the copy number whole", () => {
		const long = `Loja ${"x".repeat(LOCATION_NAME_MAX_LENGTH - 5)}`;

		const copy = copiedUnitName(long, undefined, undefined, none);

		expect(copy).toHaveLength(LOCATION_NAME_MAX_LENGTH);
		expect(copy).toBe(`${long.slice(0, LOCATION_NAME_MAX_LENGTH - 8)} cópia 1`);
	});

	test("does not leave a space before the copy number when it shortens", () => {
		const name = `${"a".repeat(51)} b${"c".repeat(7)}`;

		expect(copiedUnitName(name, undefined, undefined, none)).toBe(
			`${"a".repeat(51)} cópia 1`,
		);
	});

	test("numbers a copy that would grow past the limit by renumbering", () => {
		const name = `13${"x".repeat(LOCATION_NAME_MAX_LENGTH - 2)}`;

		const copy = copiedUnitName(name, 13, 100, none);

		expect(copy).toBe(`${name.slice(0, LOCATION_NAME_MAX_LENGTH - 8)} cópia 1`);
	});
});
