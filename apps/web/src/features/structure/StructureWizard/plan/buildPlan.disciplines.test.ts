import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import type { AdjustmentDraft } from "../draft/wizardDraftDisciplines";
import { draftOf } from "../draft/wizardDraftFixtures";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { buildPlan } from "./buildPlan";

const identity = (key: string) => key;

const plumbing: DisciplineDefaults = {
	id: "plumbing",
	name: "Hidráulica",
	type: "base",
	appliesEverywhere: true,
};
const pool: DisciplineDefaults = {
	id: "pool",
	name: "Piscina",
	type: "extra",
	appliesEverywhere: false,
};

const unit = (floor: number, final: number) =>
	`tower:tower-0:floor:${floor}:unit:${final}`;
const hall = (floor: number) => `tower:tower-0:floor:${floor}:hall`;

const adjustment = (
	rest: Partial<AdjustmentDraft> & { addresses: string[] },
): AdjustmentDraft => ({
	key: "adjustment-1",
	target: { kind: "marked" },
	on: [],
	off: [],
	...rest,
});

function twoFloors(rest: Partial<WizardDraft> = {}): WizardDraft {
	return {
		...draftOf({ last: "2", finals: "01, 02", ground: false, hall: true }),
		...rest,
	};
}

const withExceptions = (plan: ReturnType<typeof buildPlan>) =>
	plan.locations
		.filter((location) => "disciplines" in location)
		.map(({ id, disciplines }) => [id, disciplines]);

describe("the disciplines of the request", () => {
	test("sends no discipline and no exception for a draft without any", () => {
		const plan = buildPlan(twoFloors(), identity, undefined, [], [plumbing]);

		expect(plan.disciplines).toEqual([]);
		expect(withExceptions(plan)).toEqual([]);
	});

	test("sends a discipline of the draft that applies everywhere, with the id of the draft and no exception", () => {
		const draft = twoFloors({
			disciplines: [
				{ id: "gesso-id", name: " Gesso ", appliesEverywhere: true },
			],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing]);

		expect(plan.disciplines).toEqual([
			{ id: "gesso-id", name: "Gesso", appliesEverywhere: true },
		]);
		expect(withExceptions(plan)).toEqual([]);
	});

	test("sends the exception only to the locations of an adjustment that turns a discipline off", () => {
		const draft = twoFloors({
			adjustments: [
				adjustment({
					target: { kind: "floor", floor: "tower:tower-0:floor:2" },
					addresses: [unit(2, 1), unit(2, 2), hall(2)],
					off: ["plumbing"],
				}),
			],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing]);

		const off = [{ disciplineId: "plumbing", applies: false }];
		expect(withExceptions(plan)).toEqual([
			[unit(2, 1), off],
			[unit(2, 2), off],
			[hall(2), off],
		]);
	});

	test("sends nothing for an adjustment that turns on what is already the default", () => {
		const draft = twoFloors({
			adjustments: [adjustment({ addresses: [unit(1, 1)], on: ["plumbing"] })],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing]);

		expect(withExceptions(plan)).toEqual([]);
	});

	test("sends the exception that turns on a discipline that is off by default, on the project or in the draft", () => {
		const draft = twoFloors({
			disciplines: [{ id: "forro", name: "Forro", appliesEverywhere: false }],
			adjustments: [
				adjustment({
					addresses: [unit(1, 1)],
					on: ["pool", "forro"],
				}),
			],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing, pool]);

		expect(withExceptions(plan)).toEqual([
			[
				unit(1, 1),
				[
					{ disciplineId: "pool", applies: true },
					{ disciplineId: "forro", applies: true },
				],
			],
		]);
	});

	test("never sends exceptions to a floor or a tower", () => {
		const draft = twoFloors({
			adjustments: [
				adjustment({
					addresses: ["tower:tower-0", "tower:tower-0:floor:1", unit(1, 1)],
					off: ["plumbing"],
				}),
			],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing]);

		expect(withExceptions(plan).map(([id]) => id)).toEqual([unit(1, 1)]);
	});

	test("ignores an address the plan does not have yet, without breaking", () => {
		const draft = twoFloors({
			adjustments: [
				adjustment({
					addresses: [unit(5, 1), unit(1, 1)],
					off: ["plumbing"],
				}),
			],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing]);

		expect(withExceptions(plan).map(([id]) => id)).toEqual([unit(1, 1)]);
	});

	test("lets a later adjustment win over an earlier one", () => {
		const draft = twoFloors({
			adjustments: [
				adjustment({
					key: "adjustment-1",
					addresses: [unit(1, 1)],
					off: ["plumbing"],
				}),
				adjustment({
					key: "adjustment-2",
					addresses: [unit(1, 1)],
					on: ["plumbing"],
				}),
			],
		});

		const plan = buildPlan(draft, identity, undefined, [], [plumbing]);

		expect(withExceptions(plan)).toEqual([]);
	});
});
