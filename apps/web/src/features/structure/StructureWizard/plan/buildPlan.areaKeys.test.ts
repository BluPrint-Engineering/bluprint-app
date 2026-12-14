import { draftOf } from "../draft/wizardDraftFixtures";
import {
	type AreaDraft,
	type FloorAreaDraft,
	restoreWizardDraft,
	storeWizardDraft,
	type TowerAreaDraft,
	type WizardDraft,
} from "../draft/wizardDraftFormat";
import { nextAreaKey } from "../draft/wizardDraftKeys";
import { buildPlan } from "./buildPlan";

const identity = (key: string) => key;

const area = (key: string, name: string): AreaDraft => ({
	key,
	name,
	typology: null,
});

const towerArea = (
	key: string,
	name: string,
	towers: TowerAreaDraft["towers"] = "all",
): TowerAreaDraft => ({
	key,
	name,
	typology: null,
	towers,
});

const floorArea = (
	key: string,
	name: string,
	rest: Partial<FloorAreaDraft> = {},
): FloorAreaDraft => ({
	key,
	tower: "tower-0",
	floor: { kind: "numbered", number: 1 },
	name,
	typology: null,
	...rest,
});

const idOf = (plan: ReturnType<typeof buildPlan>, name: string) =>
	plan.locations.find((location) => location.name === name)?.id;

function small(rest: Partial<WizardDraft> = {}): WizardDraft {
	return {
		...draftOf({ last: "1", finals: "01", ground: false, hall: false }),
		...rest,
	};
}

describe("the address of a common area", () => {
	test("keeps the address and the id of a project area when another one is removed", () => {
		const before = small({
			projectAreas: [area("a1", "Garagem"), area("a2", "Salão de festas")],
		});
		const after = { ...before, projectAreas: [area("a2", "Salão de festas")] };

		expect(idOf(buildPlan(before, identity), "Salão de festas")).toBe(
			"project:area:a2",
		);
		expect(idOf(buildPlan(after, identity), "Salão de festas")).toBe(
			"project:area:a2",
		);
	});

	test("keeps the address of a tower area when another one is removed", () => {
		const both = {
			...draftOf(
				{ last: "1", finals: "01", ground: false, hall: false },
				{ last: "1", finals: "01", ground: false, hall: false },
			),
			towerAreas: [
				towerArea("a1", "Garagem"),
				towerArea("a2", "Salão de festas"),
			],
		};
		const without = {
			...both,
			towerAreas: [towerArea("a2", "Salão de festas")],
		};

		expect(
			buildPlan(both, identity)
				.locations.filter((location) => location.name === "Salão de festas")
				.map((location) => location.id),
		).toEqual(["tower:tower-0:area:a2", "tower:tower-1:area:a2"]);
		expect(
			buildPlan(without, identity)
				.locations.filter((location) => location.name === "Salão de festas")
				.map((location) => location.id),
		).toEqual(["tower:tower-0:area:a2", "tower:tower-1:area:a2"]);
	});

	test("gives two towers two addresses for the same tower area", () => {
		const draft = {
			...draftOf(
				{ last: "1", finals: "01", ground: false, hall: false },
				{ last: "1", finals: "01", ground: false, hall: false },
			),
			towerAreas: [towerArea("a1", "Salão de festas")],
		};

		const plan = buildPlan(draft, identity);

		expect(
			plan.towers.map((tower) => tower.areas.map(({ key }) => key)),
		).toEqual([["tower:tower-0:area:a1"], ["tower:tower-1:area:a1"]]);
	});

	test("keeps the address of a floor area when another one on the floor is removed", () => {
		const before = small({
			floorAreas: [floorArea("f1", "Terraço"), floorArea("f2", "Lavanderia")],
		});
		const after = { ...before, floorAreas: [floorArea("f2", "Lavanderia")] };

		expect(idOf(buildPlan(before, identity), "Lavanderia")).toBe(
			"tower:tower-0:floor:1:area:f2",
		);
		expect(idOf(buildPlan(after, identity), "Lavanderia")).toBe(
			"tower:tower-0:floor:1:area:f2",
		);
	});

	test("keeps the address of a floor area when the hall on each floor is turned on", () => {
		const without = small({ floorAreas: [floorArea("f1", "Terraço")] });
		const withHall = {
			...without,
			towers: without.towers.map((tower) => ({ ...tower, hall: true })),
		};

		expect(idOf(buildPlan(without, identity), "Terraço")).toBe(
			"tower:tower-0:floor:1:area:f1",
		);
		expect(idOf(buildPlan(withHall, identity), "Terraço")).toBe(
			"tower:tower-0:floor:1:area:f1",
		);
		expect(idOf(buildPlan(withHall, identity), "Hall")).toBe(
			"tower:tower-0:floor:1:hall",
		);
	});

	test("gives the hall of each floor and the entrance hall an address without a position", () => {
		const draft = small({
			towers: small().towers.map((tower) => ({
				...tower,
				ground: true,
				hall: true,
			})),
		});

		const plan = buildPlan(draft, identity);

		expect(idOf(plan, "Hall de entrada")).toBe("tower:tower-0:ground:hall");
		expect(idOf(plan, "Hall")).toBe("tower:tower-0:floor:1:hall");
	});
});

describe("the request with common areas", () => {
	test("has the locations, names, parents and positions the list order gives", () => {
		const draft = {
			...draftOf(
				{ last: "1", finals: "01", ground: false, hall: true },
				{ last: "1", finals: "01", ground: false, hall: false },
			),
			projectAreas: [area("p1", "Guarita"), area("p2", "Piscina")],
			towerAreas: [towerArea("t1", "Salão de festas")],
			floorAreas: [floorArea("f1", "Terraço", { tower: "tower-1" })],
		};

		const plan = buildPlan(draft, identity);

		expect(
			plan.locations.map(({ id, parentId, type, name, position }) => [
				id,
				parentId,
				type,
				name,
				position,
			]),
		).toEqual([
			["tower:tower-0", null, "tower", "Torre A", 0],
			["tower:tower-0:floor:1", "tower:tower-0", "floor", "1º andar", 0],
			[
				"tower:tower-0:floor:1:unit:1",
				"tower:tower-0:floor:1",
				"unit",
				"101",
				0,
			],
			[
				"tower:tower-0:floor:1:hall",
				"tower:tower-0:floor:1",
				"common_area",
				"Hall",
				1,
			],
			[
				"tower:tower-0:area:t1",
				"tower:tower-0",
				"common_area",
				"Salão de festas",
				1,
			],
			["tower:tower-1", null, "tower", "Torre B", 1],
			["tower:tower-1:floor:1", "tower:tower-1", "floor", "1º andar", 0],
			[
				"tower:tower-1:floor:1:unit:1",
				"tower:tower-1:floor:1",
				"unit",
				"101",
				0,
			],
			[
				"tower:tower-1:floor:1:area:f1",
				"tower:tower-1:floor:1",
				"common_area",
				"Terraço",
				1,
			],
			[
				"tower:tower-1:area:t1",
				"tower:tower-1",
				"common_area",
				"Salão de festas",
				1,
			],
			["project:area:p1", null, "common_area", "Guarita", 2],
			["project:area:p2", null, "common_area", "Piscina", 3],
		]);
	});
});

describe("restoring areas", () => {
	test("brings back the same areas and does not repeat a key for one created later", () => {
		const draft = small({
			projectAreas: [area("area-500", "Guarita")],
			towerAreas: [towerArea("area-501", "Salão de festas")],
		});

		const restored = restoreWizardDraft(storeWizardDraft(draft));

		expect(restored.projectAreas).toEqual(draft.projectAreas);
		expect(restored.towerAreas).toEqual(draft.towerAreas);
		expect(nextAreaKey()).toBe("area-502");
	});
});
