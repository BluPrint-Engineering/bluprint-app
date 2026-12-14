import type { DisciplineDefaults } from "./disciplineAdjustments";
import {
	type AdjustmentDraft,
	combinedDisciplines,
	withNewAdjustment,
	withNewDiscipline,
	withoutAdjustment,
	withoutDiscipline,
} from "./wizardDraftDisciplines";
import { draftOf } from "./wizardDraftFixtures";
import {
	type FloorAreaDraft,
	restoreWizardDraft,
	storedWizardDraftSchema,
	storeWizardDraft,
	type WizardDraft,
} from "./wizardDraftFormat";
import { nextAdjustmentKey } from "./wizardDraftKeys";
import { withCleanRules, withEditedRules } from "./wizardDraftRules";

const unit = (floor: number, final: number) =>
	`tower:tower-0:floor:${floor}:unit:${final}`;
const hall = (floor: number) => `tower:tower-0:floor:${floor}:hall`;

const adjustment = (
	key: string,
	rest: Partial<AdjustmentDraft> & { addresses: string[] },
): AdjustmentDraft => ({
	key,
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

const withLast = (draft: WizardDraft, last: string): WizardDraft => ({
	...draft,
	towers: draft.towers.map((tower) => ({
		...tower,
		ranges: tower.ranges.map((range) => ({ ...range, last })),
	})),
});

const secondFloor = adjustment("adjustment-1", {
	target: { kind: "floor", floor: "tower:tower-0:floor:2" },
	addresses: [unit(2, 1), unit(2, 2), hall(2)],
	off: ["plumbing"],
});

describe("editing the disciplines of the draft", () => {
	test("puts a new discipline in the draft with an id of its own", () => {
		const once = withNewDiscipline(twoFloors(), {
			name: "Gesso",
			appliesEverywhere: true,
		});
		const twice = withNewDiscipline(once, {
			name: "Forro",
			appliesEverywhere: false,
		});

		expect(twice.disciplines).toEqual([
			{ id: expect.any(String), name: "Gesso", appliesEverywhere: true },
			{ id: expect.any(String), name: "Forro", appliesEverywhere: false },
		]);
		expect(twice.disciplines[0]?.id).not.toBe(twice.disciplines[1]?.id);
	});

	test("takes a discipline out of the draft and of every adjustment, and keeps the others", () => {
		const draft = twoFloors({
			disciplines: [
				{ id: "gesso", name: "Gesso", appliesEverywhere: true },
				{ id: "forro", name: "Forro", appliesEverywhere: false },
			],
			adjustments: [
				adjustment("adjustment-1", {
					addresses: [unit(1, 1)],
					on: ["gesso", "forro"],
					off: ["plumbing", "gesso"],
				}),
			],
		});

		const result = withoutDiscipline(draft, "gesso");

		expect(result.disciplines.map(({ id }) => id)).toEqual(["forro"]);
		expect(result.adjustments).toEqual([
			adjustment("adjustment-1", {
				addresses: [unit(1, 1)],
				on: ["forro"],
				off: ["plumbing"],
			}),
		]);
	});

	test("puts an adjustment with a key of its own at the end and takes it out by key", () => {
		const byHand = { ...secondFloor, key: "by-hand" };
		const draft = twoFloors({ adjustments: [byHand] });

		const added = withNewAdjustment(draft, {
			target: { kind: "tower", tower: "tower:tower-0" },
			addresses: [unit(1, 1)],
			on: ["pool"],
			off: [],
		});

		expect(added.adjustments.map(({ target }) => target.kind)).toEqual([
			"floor",
			"tower",
		]);
		const key = added.adjustments[1]?.key ?? "";
		expect(key).not.toBe("by-hand");
		expect(withoutAdjustment(added, key).adjustments).toEqual([byHand]);
	});
});

describe("the sum of the disciplines", () => {
	const project = (id: string, type: DisciplineDefaults["type"]) => ({
		id,
		name: id,
		type,
		appliesEverywhere: true,
	});
	const drafted = (count: number) =>
		twoFloors({
			disciplines: Array.from({ length: count }, (_, at) => ({
				id: `draft-${at}`,
				name: `Rascunho ${at}`,
				appliesEverywhere: true,
			})),
		});

	test("joins the disciplines of the project and of the draft", () => {
		const { disciplines, limitReached } = combinedDisciplines(drafted(1), [
			project("general", "general"),
			project("plumbing", "base"),
		]);

		expect(disciplines.map(({ id }) => id)).toEqual([
			"general",
			"plumbing",
			"draft-0",
		]);
		expect(disciplines[2]).toEqual({
			id: "draft-0",
			name: "Rascunho 0",
			type: "extra",
			appliesEverywhere: true,
		});
		expect(limitReached).toBe(false);
	});

	test("reaches the limit with 10 extras between the two", () => {
		const extras = Array.from({ length: 4 }, (_, at) =>
			project(`project-${at}`, "extra"),
		);
		const base = [project("general", "general"), project("plumbing", "base")];

		expect(
			combinedDisciplines(drafted(5), [...base, ...extras]).limitReached,
		).toBe(false);
		expect(
			combinedDisciplines(drafted(6), [...base, ...extras]).limitReached,
		).toBe(true);
	});

	test("counts the draft alone when the project is not known", () => {
		expect(combinedDisciplines(drafted(10)).limitReached).toBe(true);
	});
});

describe("cleaning the adjustments with the rules", () => {
	const draft = twoFloors({ adjustments: [secondFloor] });

	test("keeps an adjustment until the cleaning, even when its floor is gone", () => {
		const shortened = withLast(draft, "1");

		expect(shortened.adjustments).toEqual([secondFloor]);
	});

	test("drops the adjustment of a floor that no longer exists when the cleaning runs", () => {
		expect(withCleanRules(withLast(draft, "1")).adjustments).toEqual([]);
	});

	test("takes out only the addresses that are gone and keeps the order", () => {
		const both = twoFloors({
			adjustments: [
				adjustment("adjustment-1", { addresses: [unit(1, 1), unit(2, 1)] }),
				secondFloor,
				adjustment("adjustment-3", { addresses: [unit(1, 2)] }),
			],
		});

		const cleaned = withCleanRules(withLast(both, "1")).adjustments;

		expect(cleaned.map(({ key, addresses }) => [key, addresses])).toEqual([
			["adjustment-1", [unit(1, 1)]],
			["adjustment-3", [unit(1, 2)]],
		]);
	});

	test("keeps the adjustments of a tower whose range cannot be read yet", () => {
		const typing = withLast(draft, "");

		expect(withCleanRules(typing).adjustments).toEqual([secondFloor]);
	});

	test("drops the addresses of a tower that was removed", () => {
		const removed = {
			...draft,
			towers: draftOf({ last: "2" }, { last: "2" }).towers.slice(1),
		};

		expect(withCleanRules(removed).adjustments).toEqual([]);
	});

	test("cleans when an edit changes the places that exist, such as taking out a floor area", () => {
		const area: FloorAreaDraft = {
			key: "f1",
			tower: "tower-0",
			floor: { kind: "numbered", number: 1 },
			name: "Terraço",
			typology: null,
		};
		const before = twoFloors({
			floorAreas: [area],
			adjustments: [
				adjustment("adjustment-1", {
					addresses: ["tower:tower-0:floor:1:area:f1"],
				}),
			],
		});

		const after = withEditedRules(before, { ...before, floorAreas: [] });

		expect(after.adjustments).toEqual([]);
	});

	test("leaves the adjustments alone when an edit changes no place", () => {
		const before = twoFloors({ adjustments: [secondFloor] });

		const after = withEditedRules(before, { ...before, numbering: "digits" });

		expect(after.adjustments).toEqual([secondFloor]);
	});
});

describe("storing and restoring the disciplines and adjustments", () => {
	test("brings back the same disciplines, ids, adjustments, keys, targets and order", () => {
		const adjustments = [
			secondFloor,
			adjustment("adjustment-7", {
				target: { kind: "tower", tower: "tower:tower-0" },
				addresses: [unit(1, 1)],
				on: ["gesso"],
			}),
			adjustment("adjustment-8", {
				addresses: [unit(1, 2), hall(1)],
				on: ["gesso"],
				off: ["plumbing"],
			}),
		];
		const draft = twoFloors({
			disciplines: [
				{
					id: "0190a000-0000-7000-8000-0000000000d1",
					name: "Gesso",
					appliesEverywhere: true,
				},
				{
					id: "0190a000-0000-7000-8000-0000000000d2",
					name: "Forro",
					appliesEverywhere: false,
				},
			],
			adjustments,
		});

		const stored = storedWizardDraftSchema.parse(
			JSON.parse(JSON.stringify(storeWizardDraft(draft))),
		);
		const restored = restoreWizardDraft(stored);

		expect(restored.disciplines).toEqual(draft.disciplines);
		expect(restored.adjustments).toEqual(adjustments);
	});

	test("does not repeat the key of an adjustment for one created after restoring", () => {
		const draft = twoFloors({
			adjustments: [adjustment("adjustment-900", { addresses: [unit(1, 1)] })],
		});

		restoreWizardDraft(storeWizardDraft(draft));

		expect(nextAdjustmentKey()).toBe("adjustment-901");
	});

	test("cleans the adjustments of places that are gone while restoring", () => {
		const draft = withLast(twoFloors({ adjustments: [secondFloor] }), "1");

		expect(restoreWizardDraft(storeWizardDraft(draft)).adjustments).toEqual([]);
	});
});
