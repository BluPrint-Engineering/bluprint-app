import { describe, expect, test } from "vitest";
import { plain } from "./duplicateFixtures";
import { duplicateLine } from "./reserveText";

describe("duplicateLine", () => {
	test("says what the copy uses and what is left", () => {
		expect(plain(duplicateLine(4, 12))).toBe(
			"Usa 4 das 12 unidades que restam nesta obra.\nDepois, sobram 8.",
		);
	});

	test("says the only unit left in the singular", () => {
		expect(plain(duplicateLine(1, 1))).toBe(
			"Usa 1 da única unidade que resta nesta obra.\nDepois, sobram 0.",
		);
	});

	test("says one left over in the singular", () => {
		expect(plain(duplicateLine(11, 12))).toBe(
			"Usa 11 das 12 unidades que restam nesta obra.\nDepois, sobra 1.",
		);
	});
});
