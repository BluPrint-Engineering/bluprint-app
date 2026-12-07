import { describe, expect, test } from "vitest";
import { plain } from "./duplicateFixtures";
import { duplicateOverText } from "./reserveText";

describe("duplicateOverText", () => {
	test("says how many the copy uses and how many remain", () => {
		expect(plain(duplicateOverText("Duplicar o 9º andar", 4, 2))).toBe(
			"Duplicar o 9º andar usa 4 unidades e restam 2.",
		);
		expect(plain(duplicateOverText("Duplicar a Torre A", 6, 1))).toBe(
			"Duplicar a Torre A usa 6 unidades e resta 1.",
		);
	});

	test("says the reserva is over when nothing remains", () => {
		expect(duplicateOverText("Duplicar a unidade 903", 1, 0)).toBe(
			"Duplicar a unidade 903 usa 1 unidade e a reserva da obra acabou.",
		);
	});
});
