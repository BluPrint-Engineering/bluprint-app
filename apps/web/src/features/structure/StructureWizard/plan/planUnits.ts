import {
	type Assignments,
	assignUnits,
	type DraftUnit,
} from "../draft/assignmentRules";
import { type Numbering, type Stack, towerFloors } from "../draft/floorRanges";
import type { TowerDraft, WizardDraft } from "../draft/wizardDraftFormat";
import { unitAddress } from "./planAddresses";
import type { PlanContext, PlanTally, UnitOutcomeOf } from "./planContext";
import type { PlanUnit } from "./planTypes";

export function unitOutcomes(
	draft: WizardDraft,
	numbering: Numbering,
): { assignments: Assignments; outcomeOf: UnitOutcomeOf } {
	const draftUnits: DraftUnit[] = draft.towers.flatMap((tower) =>
		(towerFloors(tower.ranges, numbering) ?? []).flatMap(({ number, stacks }) =>
			stacks.map(({ position }) => ({
				tower: tower.key,
				floor: number,
				final: position,
			})),
		),
	);
	const assignments = assignUnits(draftUnits, draft.rules);
	const outcomes = new Map(
		assignments.units.map(({ unit, outcome }) => [
			JSON.stringify([unit.tower, unit.floor, unit.final]),
			outcome,
		]),
	);
	return {
		assignments,
		outcomeOf: (tower, floor, final) =>
			outcomes.get(JSON.stringify([tower, floor, final])),
	};
}

function tallyUnit(
	tally: PlanTally,
	typeKey: string | null,
	typeId: string | null,
) {
	if (typeKey === null || typeId === null) tally.untyped++;
	else tally.typedUnits.set(typeKey, (tally.typedUnits.get(typeKey) ?? 0) + 1);
}

export interface UnitPlace {
	tower: TowerDraft;
	floor: number;
	floorId: string;
	range: string;
}

export function planUnit(
	context: PlanContext,
	{ tower, floor, floorId, range }: UnitPlace,
	stack: Stack,
	at: number,
): PlanUnit {
	const { names, resolvedId } = context.typologies;
	const name = `${floor}${stack.label}`;
	const outcome = context.outcomeOf(tower.key, floor, stack.position);
	const ruled = outcome?.kind === "typology" ? outcome.typology : null;
	const unitKey = unitAddress(tower.key, floor, stack.position);
	const typeKey = ruled !== null && names.has(ruled) ? ruled : null;
	const typeId = resolvedId(typeKey, "unit");
	context.add(unitKey, floorId, "unit", name, at, typeId);
	const unit = {
		key: unitKey,
		name,
		range,
		rule: outcome?.kind === "typology" ? outcome.rule : null,
	};
	if (outcome?.kind === "conflict") {
		return { ...unit, typology: null, typologyKey: null, conflict: true };
	}
	tallyUnit(context.tally, typeKey, typeId);
	return {
		...unit,
		typology: typeKey === null ? null : (names.get(typeKey) ?? null),
		typologyKey: typeKey,
		conflict: false,
	};
}
