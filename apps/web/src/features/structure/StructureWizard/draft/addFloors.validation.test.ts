import { describe, expect, test } from "vitest";
import { numberedFloors, tower } from "@/test/structureApi/builders";
import { type Extended, withCobertura, withTyped } from "./addFloorsFixtures";
import { extendFacts } from "./towerNow";
import { extendedDraft } from "./wizardDraftStart";
import { validateDraft } from "./wizardDraftValidation";

const firstFieldOf = (draft: Extended) =>
	`${draft.towers[0]?.ranges[0]?.key}-first`;

describe("validateDraft for added floors", () => {
	const existing = tower("Torre B", numberedFloors(1, 4, 2));

	function errorsFor(first: string, last: string, named = true) {
		const draft = withTyped(extendedDraft(existing, []), {
			first,
			last,
		});
		return {
			errors: validateDraft(draft, extendFacts(existing, named)),
			first: firstFieldOf(draft),
		};
	}

	test("accepts floors above the last one", () => {
		expect(errorsFor("5", "6").errors).toEqual({});
	});

	test("refuses a floor the tower already has, by name", () => {
		const { errors, first } = errorsFor("4", "6");

		expect(errors).toEqual({ [first]: "A Torre B já tem o 4º andar." });
	});

	test("refuses a range that crosses an existing floor", () => {
		expect(Object.values(errorsFor("0", "9").errors)).toEqual([
			"Use um andar a partir do 1º.",
		]);
		const { errors, first } = errorsFor("3", "5");
		expect(errors[first]).toBe("A Torre B já tem o 3º andar.");
	});

	test("speaks of the obra when the tower is the only one", () => {
		const { errors, first } = errorsFor("2", "6", false);

		expect(errors[first]).toBe("A obra já tem o 2º andar.");
	});

	test("refuses floors whose units a renamed top floor already has", () => {
		const draft = withTyped(extendedDraft(withCobertura(), []), {
			last: "5",
		});

		expect(draft.towers[0]?.ranges[0]?.first).toBe("4");
		expect(validateDraft(draft, extendFacts(withCobertura(), true))).toEqual({
			[firstFieldOf(draft)]:
				"A Torre B já tem a unidade 401.\nUse outro andar ou outros finais.",
		});
	});

	test("speaks of the obra when a unit clashes on the only tower", () => {
		const draft = withTyped(extendedDraft(withCobertura(), []), {
			last: "4",
		});

		expect(
			validateDraft(draft, extendFacts(withCobertura(), false))[
				firstFieldOf(draft)
			],
		).toBe("A obra já tem a unidade 401.\nUse outro andar ou outros finais.");
	});

	test("accepts floors above the units of a renamed top floor", () => {
		const draft = withTyped(extendedDraft(withCobertura(), []), {
			first: "5",
			last: "6",
		});

		expect(validateDraft(draft, extendFacts(withCobertura(), true))).toEqual(
			{},
		);
	});
});
