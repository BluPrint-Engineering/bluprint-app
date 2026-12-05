import { withRange } from "./wizardDraftEdits";
import { draftOf } from "./wizardDraftFixtures";
import {
	type RuleDraft,
	restoreWizardDraft,
	storedWizardDraftSchema,
	storeWizardDraft,
} from "./wizardDraftFormat";
import { withCleanRules, withEditedRules } from "./wizardDraftRules";
import { initialDraft } from "./wizardDraftStart";

describe("cleaning the rules of a draft", () => {
	const [initialRule] = initialDraft().rules as [RuleDraft];
	const rule = (patch: Partial<RuleDraft>): RuleDraft => ({
		...initialRule,
		key: "rule-x",
		towers: ["tower-0"],
		...patch,
	});

	test("takes out the finals and floors a shortened range no longer has", () => {
		const base = draftOf({ first: "1", last: "6", finals: "01, 02" });
		const rules = [
			rule({ finals: [2, 3, 4], fromFloor: 5, toFloor: 9 }),
			rule({ key: "rule-y", finals: "all" }),
		];

		const cleaned = withCleanRules({ ...base, rules });

		expect(cleaned.rules).toEqual([
			expect.objectContaining({ finals: [2], fromFloor: 5, toFloor: null }),
			expect.objectContaining({ finals: "all", fromFloor: null }),
		]);
	});

	test("reads the finals of every range of the tower", () => {
		const base = draftOf({
			ranges: [
				{ first: "1", last: "3", finals: "01, 02" },
				{ first: "4", last: "6", finals: "03, 04" },
			],
		});

		const cleaned = withCleanRules({
			...base,
			rules: [rule({ finals: [1, 4, 5], fromFloor: 4, toFloor: 6 })],
		});

		expect(cleaned.rules[0]).toEqual(
			expect.objectContaining({ finals: [1, 4], fromFloor: 4, toFloor: 6 }),
		);
	});

	test("keeps what a rule chose on a tower whose ranges cannot be read yet", () => {
		const base = draftOf({ first: "1", last: "", finals: "01" });
		const rules = [rule({ finals: [3, 4], fromFloor: 2, toFloor: 4 })];

		expect(withCleanRules({ ...base, rules }).rules).toEqual(rules);
	});

	test("cleans after a change of ranges but not after a change of the rule itself", () => {
		const base = draftOf({ first: "1", last: "6", finals: "01, 02" });
		const before = { ...base, rules: [rule({ finals: [1, 2] })] };

		const ruleEdited = { ...before, rules: [rule({ finals: [4] })] };
		const rangeEdited = withRange(before, 0, "range-0-0", { finals: "01" });

		expect(withEditedRules(before, ruleEdited).rules[0]?.finals).toEqual([4]);
		expect(withEditedRules(before, rangeEdited).rules[0]?.finals).toEqual([1]);
	});

	test("cleans a stored draft when it is restored", () => {
		const base = draftOf({ first: "1", last: "6", finals: "01, 02" });
		const stored = storedWizardDraftSchema.parse(
			JSON.parse(
				JSON.stringify(
					storeWizardDraft({
						...base,
						rules: [
							rule({ finals: [1, 2, 3, 4], towers: ["tower-0", "gone"] }),
						],
					}),
				),
			),
		);

		expect(restoreWizardDraft(stored).rules).toEqual([
			expect.objectContaining({ finals: [1, 2], towers: ["tower-0"] }),
		]);
	});
});
