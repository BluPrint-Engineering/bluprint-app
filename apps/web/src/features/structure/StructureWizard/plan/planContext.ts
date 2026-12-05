import type { ReserveParts } from "../../locations/reserveText";
import type { UnitOutcome } from "../draft/assignmentRules";
import type { Numbering } from "../draft/floorRanges";
import type { ExtendFacts } from "../draft/towerNow";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import type { AddLocation } from "./planLocations";
import type { PlanTypologies } from "./planTypologies";

export interface PlanTally {
	spend: ReserveParts;
	typedUnits: Map<string, number>;
	untyped: number;
}

export type UnitOutcomeOf = (
	tower: string,
	floor: number,
	final: number,
) => UnitOutcome | undefined;

export interface PlanContext {
	draft: WizardDraft;
	facts: ExtendFacts | undefined;
	numbering: Numbering;
	several: boolean;
	add: AddLocation;
	typologies: PlanTypologies;
	outcomeOf: UnitOutcomeOf;
	tally: PlanTally;
}
