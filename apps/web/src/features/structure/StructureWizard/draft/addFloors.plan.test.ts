import { describe, expect, test } from "vitest";
import { floor, tower } from "@/test/structureApi/builders";
import { typologyOf } from "@/test/structureApi/typologies";
import { buildPlan } from "../plan/buildPlan";
import { identity, withTyped } from "./addFloorsFixtures";
import { extendFacts } from "./towerNow";
import { extendedDraft } from "./wizardDraftStart";

describe("buildPlan for added floors", () => {
	const typed = (name: string) => ({ name, typology: "Tipologia A" });
	const existing = tower("Torre B", [
		floor("1º andar", [typed("101"), typed("102")]),
		floor("2º andar", [typed("201"), typed("202")]),
		floor("Cobertura", ["301"]),
	]);
	const type = typologyOf("Tipologia A", ["Sala"]);

	function plan(
		last: string,
		edit?: (draft: ReturnType<typeof extendedDraft>) => void,
	) {
		const draft = withTyped(extendedDraft(existing, [type]), { last });
		edit?.(draft);
		return {
			draft,
			plan: buildPlan(draft, identity, extendFacts(existing, true), [type]),
		};
	}

	test("hangs the new floors under the tower that exists, numbered on from its last floor", () => {
		const { plan: built } = plan("4");

		const floors = built.locations.filter(({ type: kind }) => kind === "floor");
		expect(
			floors.map(({ name, parentId, position }) => [name, parentId, position]),
		).toEqual([
			["3º andar", existing.id, 2],
			["4º andar", existing.id, 3],
		]);
		expect(built.locations.some(({ type: kind }) => kind === "tower")).toBe(
			false,
		);
	});

	test("numbers the units from the new floor and gives them the existing tipologia", () => {
		const { plan: built } = plan("3");

		const units = built.locations.filter(({ type: kind }) => kind === "unit");
		expect(units.map(({ name, typologyId }) => [name, typologyId])).toEqual([
			["301", type.id],
			["302", type.id],
		]);
		expect(built.typologies).toEqual([]);
		expect(built.counts).toEqual({
			towers: 0,
			floors: 1,
			units: 2,
			commonAreas: 0,
		});
	});

	test("creates a tipologia that is new and refers to the existing one by its id", () => {
		const { plan: built, draft } = plan("3", (each) => {
			each.typologies.push({
				key: "novo",
				name: "Cobertura",
				rooms: ["Sala"],
				locationType: "unit",
			});
			each.rules = [
				{
					key: "r1",
					towers: [each.towers[0]?.key ?? ""],
					finals: [1],
					fromFloor: null,
					toFloor: null,
					typology: type.id,
				},
				{
					key: "r2",
					towers: [each.towers[0]?.key ?? ""],
					finals: [2],
					fromFloor: null,
					toFloor: null,
					typology: "novo",
				},
			];
		});

		expect(draft.typologies).toHaveLength(1);
		expect(built.typologies.map(({ name }) => name)).toEqual(["Cobertura"]);
		const units = built.locations.filter(({ type: kind }) => kind === "unit");
		expect(units.map(({ typologyId }) => typologyId)).toEqual([
			type.id,
			built.typologies[0]?.id,
		]);
		expect(
			built.typologyCounts.map(({ name, units: count }) => [name, count]),
		).toEqual([
			["Tipologia A", 1],
			["Cobertura", 1],
		]);
	});

	test("puts a common area of one floor under the new floor and the hall in each new floor", () => {
		const { plan: built } = plan("4", (each) => {
			each.towers = each.towers.map((one) => ({ ...one, hall: true }));
			each.towers[0]?.ranges.forEach((range) => {
				range.finals = "01, 02";
			});
			each.floorAreas = [
				{
					key: "a",
					tower: each.towers[0]?.key ?? "",
					floor: { kind: "numbered", number: 4 },
					name: "Terraço",
					typology: null,
				},
			];
		});

		const areas = built.locations.filter(
			({ type: kind }) => kind === "common_area",
		);
		expect(areas.map(({ name }) => name)).toEqual(["Hall", "Hall", "Terraço"]);
		expect(
			built.towers[0]?.floors.map(({ label, added }) => [label, added]),
		).toEqual([
			["3º", true],
			["4º", true],
		]);
	});

	test("lists the tower under its real name", () => {
		expect(plan("3").plan.towers[0]?.name).toBe("Torre B");
	});
});
