import { cleanRules, type DraftTowerShape } from "./assignmentRules";
import { disciplineLocations } from "./disciplineLocations";
import { towerFloors } from "./floorRanges";
import { withCleanAdjustments } from "./wizardDraftDisciplines";
import type { RuleDraft, WizardDraft } from "./wizardDraftFormat";
import { nextRuleKey } from "./wizardDraftKeys";

export function wholeTowerRule(towerKey: string, typology: string): RuleDraft {
	return {
		key: nextRuleKey(),
		towers: [towerKey],
		finals: "all",
		fromFloor: null,
		toFloor: null,
		typology,
	};
}

export function withNewRule(
	draft: WizardDraft,
	typologyKey?: string,
): WizardDraft {
	const typology =
		typologyKey ??
		draft.typologies.find((item) => item.locationType === "unit")?.key;
	const first = draft.towers[0];
	if (!typology || !first) return draft;
	return {
		...draft,
		rules: [...draft.rules, wholeTowerRule(first.key, typology)],
	};
}

export function towerShapes(draft: WizardDraft): DraftTowerShape[] {
	return draft.towers.flatMap((tower): DraftTowerShape[] => {
		const floors = towerFloors(tower.ranges, draft.numbering);
		if (!floors) return [];
		const finals = new Set(
			floors.flatMap(({ stacks }) => stacks.map(({ position }) => position)),
		);
		return [
			{
				key: tower.key,
				finals: [...finals].sort((a, b) => a - b),
				floors: floors.map(({ number }) => number),
			},
		];
	});
}

export function withCleanRules(draft: WizardDraft): WizardDraft {
	const shapes = towerShapes(draft);
	const known = new Set(shapes.map(({ key }) => key));
	const unreadable = new Set(
		draft.towers.map(({ key }) => key).filter((key) => !known.has(key)),
	);
	const cleaned = cleanRules(
		draft.rules,
		draft.towers.map(
			({ key }) =>
				shapes.find((shape) => shape.key === key) ?? {
					key,
					finals: [],
					floors: [],
				},
		),
	);
	return withCleanAdjustments({
		...draft,
		rules: draft.rules.map((rule, at) =>
			rule.towers.some((key) => unreadable.has(key))
				? {
						...rule,
						towers: rule.towers.filter((key) =>
							draft.towers.some((tower) => tower.key === key),
						),
					}
				: (cleaned[at] ?? rule),
		),
	});
}

const shapeKey = (draft: WizardDraft) =>
	JSON.stringify([
		draft.towers.map(({ key }) => key),
		draft.rules.map(({ towers }) => towers),
		towerShapes(draft),
		disciplineLocations(draft).map(({ address }) => address),
	]);

export function withEditedRules(
	before: WizardDraft,
	after: WizardDraft,
): WizardDraft {
	return shapeKey(before) === shapeKey(after) ? after : withCleanRules(after);
}
