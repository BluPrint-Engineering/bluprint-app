import { towerFloorChoices } from "./areaFloor";
import { draftOf } from "./wizardDraftFixtures";
import type { TowerDraft } from "./wizardDraftFormat";

function firstTower(draft: ReturnType<typeof draftOf>): TowerDraft {
	const tower = draft.towers[0];
	if (!tower) throw new Error("draftOf always builds a tower");
	return tower;
}

describe("towerFloorChoices", () => {
	test("lists numbered floors from the highest to the lowest, then the ground floor", () => {
		const tower = firstTower(
			draftOf({
				ground: true,
				ranges: [
					{ first: "2", last: "3" },
					{ first: "9", last: "10" },
				],
			}),
		);

		expect(
			towerFloorChoices(tower, "digits").map(({ label }) => label),
		).toEqual(["10º andar", "9º andar", "3º andar", "2º andar", "Térreo"]);
	});

	test("omits the ground floor when the tower has none", () => {
		const tower = firstTower(draftOf({ ground: false, last: "2" }));

		expect(
			towerFloorChoices(tower, "digits").map(({ label }) => label),
		).toEqual(["2º andar", "1º andar"]);
	});

	test("lists only the ground floor while the ranges are blank", () => {
		const tower = firstTower(draftOf({ first: "", last: "", ground: true }));

		expect(
			towerFloorChoices(tower, "digits").map(({ label }) => label),
		).toEqual(["Térreo"]);
	});
});
