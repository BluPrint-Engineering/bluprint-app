import type { ReserveParts } from "../../locations/reserveText";
import {
	type DisciplineDefaults,
	disciplineExceptions,
} from "../draft/disciplineAdjustments";
import { disciplineLocations } from "../draft/disciplineLocations";
import type { ExtendFacts } from "../draft/towerNow";
import { combinedDisciplines } from "../draft/wizardDraftDisciplines";
import type { WizardDraft } from "../draft/wizardDraftFormat";
import { projectCommonAreas } from "./planAreas";
import type { PlanContext, PlanTally } from "./planContext";
import { locationCounts, locationList } from "./planLocations";
import { planTower } from "./planTower";
import type { Plan, PlanCommonArea } from "./planTypes";
import {
	type KnownTypology,
	newTypologies,
	typologyCounts,
	typologyLookup,
} from "./planTypologies";
import { unitOutcomes } from "./planUnits";

export type {
	Plan,
	PlanArea,
	PlanAreaKind,
	PlanCommonArea,
	PlanFloor,
	PlanTower,
	PlanTowerState,
	PlanTypologyCount,
	PlanUnit,
} from "./planTypes";

const emptyTally = (): PlanTally => ({
	spend: { units: 0, floorHalls: 0, entranceHalls: 0, otherAreas: 0 },
	typedUnits: new Map(),
	untyped: 0,
});

function addProjectAreas(context: PlanContext): PlanCommonArea[] {
	const areas = projectCommonAreas(context.draft.projectAreas);
	areas.forEach((area, at) => {
		context.add(
			area.key,
			null,
			"common_area",
			area.name,
			context.draft.towers.length + at,
			context.typologies.resolvedId(area.typologyKey, "common_area"),
		);
		context.tally.spend.otherAreas++;
	});
	return areas;
}

export function buildPlan(
	draft: WizardDraft,
	idFor: (key: string) => string,
	facts?: ExtendFacts,
	known: readonly KnownTypology[] = [],
	projectDisciplines: readonly DisciplineDefaults[] = [],
): Plan {
	const numbering = draft.extend && facts ? facts.numbering : draft.numbering;
	const receivers = disciplineLocations(draft, numbering);
	const exceptions = disciplineExceptions(
		receivers,
		combinedDisciplines(draft, projectDisciplines).disciplines,
		draft.adjustments,
	);
	const { locations, add } = locationList(idFor, exceptions);
	const typologies = typologyLookup(draft, idFor, known);
	const { assignments, outcomeOf } = unitOutcomes(draft, numbering);
	const tally = emptyTally();
	const context: PlanContext = {
		draft,
		facts,
		numbering,
		several: draft.towers.length > 1,
		add,
		typologies,
		outcomeOf,
		tally,
	};

	const towers = draft.towers.map((tower, towerIndex) =>
		planTower(context, tower, towerIndex),
	);
	const projectAreas = addProjectAreas(context);

	return {
		disciplines: draft.disciplines.map(({ id, name, appliesEverywhere }) => ({
			id,
			name: name.trim(),
			appliesEverywhere,
		})),
		disciplineLocations: receivers,
		projectAreas,
		typologies: newTypologies(draft, idFor, typologies.names),
		typologyCounts: typologyCounts(
			draft,
			known,
			typologies.names,
			tally.typedUnits,
		),
		untyped: tally.untyped,
		conflicts: assignments.conflicts,
		unitsByRule: assignments.reach,
		locations,
		counts: locationCounts(locations),
		towers,
		complete: towers.every(({ state }) => state === "valid"),
		spend: tally.spend,
	};
}

export const reserveUsed = (spend: ReserveParts) =>
	spend.units + spend.floorHalls + spend.entranceHalls + spend.otherAreas;
