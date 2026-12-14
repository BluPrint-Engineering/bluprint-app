import type { RangeDraft } from "../draft/floorRanges";
import type { TowerDraft, WizardDraft } from "../draft/wizardDraftFormat";
import { initialDraft } from "../draft/wizardDraftStart";
import type { buildPlan } from "./buildPlan";

export const identity = (key: string) => key;

type RangeOf = Partial<Omit<RangeDraft, "key">>;

type TowerOf = Partial<Omit<TowerDraft, "ranges">> &
	RangeOf & { ranges?: RangeOf[] };

const rangeOf = (range: RangeOf, at: number): RangeDraft => ({
	key: `range-${at}`,
	first: "1",
	last: "3",
	finals: "01, 02",
	noUnits: false,
	...range,
});

export function draftOf(
	towers: TowerOf[],
	rest: Partial<WizardDraft> = {},
): WizardDraft {
	const initial = initialDraft();
	return {
		...initial,
		rules: initial.rules.map((rule) => ({ ...rule, towers: ["tower-0"] })),
		towers: towers.map(
			({ ranges, first, last, finals, noUnits, ...tower }, index) => ({
				key: `tower-${index}`,
				name: `Torre ${String.fromCharCode(65 + index)}`,
				ground: false,
				basements: 0,
				hall: false,
				entranceTypology: null,
				hallTypology: null,
				...tower,
				ranges: (
					ranges ?? [
						{
							...(first !== undefined && { first }),
							...(last !== undefined && { last }),
							...(finals !== undefined && { finals }),
							...(noUnits !== undefined && { noUnits }),
						},
					]
				).map(rangeOf),
			}),
		),
		...rest,
	};
}

export const namesOf = (
	plan: ReturnType<typeof buildPlan>,
	type: "tower" | "floor" | "unit" | "common_area",
) =>
	plan.locations
		.filter((location) => location.type === type)
		.map((location) => location.name);
