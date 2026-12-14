import {
	areaFloorLabel,
	floorAreaProblem,
	towerFloorChoices,
} from "./areaFloor";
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

describe("basements in the floor list", () => {
	test("come after the ground floor, the shallowest first", () => {
		const tower = firstTower(
			draftOf({ ground: true, basements: 2, last: "2" }),
		);

		expect(
			towerFloorChoices(tower, "digits").map(({ label }) => label),
		).toEqual(["2º andar", "1º andar", "Térreo", "Subsolo 1", "Subsolo 2"]);
	});

	test("call a lone basement Subsolo and list it even without a ground floor", () => {
		const tower = firstTower(
			draftOf({ ground: false, basements: 1, last: "1" }),
		);

		expect(
			towerFloorChoices(tower, "digits").map(({ label }) => label),
		).toEqual(["1º andar", "Subsolo"]);
	});

	test("refuse a basement the tower does not have", () => {
		const draft = draftOf({ basements: 1, last: "1" });

		expect(
			floorAreaProblem(
				draft,
				{
					tower: "tower-0",
					floor: { kind: "basement", depth: 2 },
					name: "Garagem",
				},
				[],
			),
		).toEqual({
			field: "floor",
			message: "Esse subsolo não existe nesta torre.",
		});
	});

	test("refuse a repeated name on the same basement but not on another", () => {
		const draft = draftOf({ basements: 2, last: "1" });
		const garage = (depth: number) => ({
			tower: "tower-0",
			floor: { kind: "basement" as const, depth },
			name: "Garagem",
		});

		expect(floorAreaProblem(draft, garage(1), [garage(1)])?.field).toBe("name");
		expect(floorAreaProblem(draft, garage(2), [garage(1)])).toBeUndefined();
	});

	test("keep naming a removed basement by its depth", () => {
		expect(areaFloorLabel({ kind: "basement", depth: 2 }, 1)).toBe("Subsolo 2");
		expect(areaFloorLabel({ kind: "basement", depth: 1 }, 1)).toBe("Subsolo");
	});
});
