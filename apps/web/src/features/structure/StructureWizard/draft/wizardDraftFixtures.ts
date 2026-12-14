import type { RangeDraft } from "./floorRanges";
import type { TowerDraft, WizardDraft } from "./wizardDraftFormat";
import { initialDraft } from "./wizardDraftStart";

type RangeOf = Partial<Omit<RangeDraft, "key">>;

type TowerOf = Partial<Omit<TowerDraft, "ranges">> &
	RangeOf & { ranges?: RangeOf[] };

export function draftOf(...towers: TowerOf[]): WizardDraft {
	const initial = initialDraft();
	return {
		...initial,
		rules: initial.rules.map((rule) => ({ ...rule, towers: ["tower-0"] })),
		towers: towers.map(
			({ ranges, first, last, finals, noUnits, ...tower }, index) => ({
				key: `tower-${index}`,
				name: `Torre ${String.fromCharCode(65 + index)}`,
				ground: true,
				basements: 0,
				hall: true,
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
				).map((range, at) => ({
					key: `range-${index}-${at}`,
					first: "1",
					last: "12",
					finals: "01, 04",
					noUnits: false,
					...range,
				})),
			}),
		),
	};
}
