import { describe, expect, test } from "vitest";
import { floor, numberedFloors, tower } from "@/test/structureApi/builders";
import { towerNowLine } from "./towerNow";

describe("towerNowLine", () => {
	test("says what the tower has today", () => {
		expect(towerNowLine(tower("Torre B", numberedFloors(1, 10, 4)), true)).toBe(
			"A Torre B tem hoje do 1º ao 10º andar. Use andares que ela ainda não tem.",
		);
	});

	test("drops the tower name when it is the only one", () => {
		expect(towerNowLine(tower("Torre A", numberedFloors(1, 1, 1)), false)).toBe(
			"A obra tem hoje o 1º andar. Use andares que ela ainda não tem.",
		);
	});

	test("repeats the article for each run of a tower with gaps", () => {
		expect(
			towerNowLine(
				tower("Torre A", [
					...numberedFloors(2, 7, 1),
					...numberedFloors(9, 10, 1),
				]),
				true,
			),
		).toBe(
			"A Torre A tem hoje do 2º ao 7º e do 9º ao 10º andar. Use andares que ela ainda não tem.",
		);
		expect(
			towerNowLine(
				tower("Torre A", [
					...numberedFloors(5, 5, 1),
					...numberedFloors(7, 7, 1),
				]),
				true,
			),
		).toBe(
			"A Torre A tem hoje o 5º e o 7º andar. Use andares que ela ainda não tem.",
		);
		expect(
			towerNowLine(
				tower("Torre A", [
					...numberedFloors(2, 3, 1),
					...numberedFloors(5, 5, 1),
				]),
				true,
			),
		).toBe(
			"A Torre A tem hoje do 2º ao 3º e o 5º andar. Use andares que ela ainda não tem.",
		);
	});

	test("says a tower without floors has none", () => {
		expect(towerNowLine(tower("Torre C"), true)).toBe(
			"A Torre C ainda não tem andares.",
		);
	});

	test("leaves the range out when no floor is numbered", () => {
		expect(
			towerNowLine(tower("Torre C", [floor("Térreo", [], ["Hall"])]), true),
		).toBe("A Torre C ainda não tem andares numerados.");
	});
});
