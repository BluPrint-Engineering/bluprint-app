import { MAX_EXTRA_DISCIPLINES } from "@bluprint/shared";
import { z } from "zod";
import { uuidV7 } from "@/lib/uuidV7";
import { towerAddress } from "../plan/planAddresses";
import {
	type DisciplineDefaults,
	tidyAdjustments,
} from "./disciplineAdjustments";
import { disciplineLocations } from "./disciplineLocations";
import { towerFloors } from "./floorRanges";
import type { WizardDraft } from "./wizardDraftFormat";
import { nextAdjustmentKey } from "./wizardDraftKeys";

export interface DisciplineDraft {
	id: string;
	name: string;
	appliesEverywhere: boolean;
}

export type AdjustmentTarget =
	| { kind: "floor"; floor: string }
	| { kind: "tower"; tower: string }
	| { kind: "marked" };

export interface AdjustmentDraft {
	key: string;
	target: AdjustmentTarget;
	addresses: string[];
	on: string[];
	off: string[];
}

export const disciplineSchema = z.strictObject({
	id: z.string(),
	name: z.string(),
	appliesEverywhere: z.boolean(),
});

const targetSchema = z.discriminatedUnion("kind", [
	z.strictObject({ kind: z.literal("floor"), floor: z.string() }),
	z.strictObject({ kind: z.literal("tower"), tower: z.string() }),
	z.strictObject({ kind: z.literal("marked") }),
]);

export const adjustmentSchema = z.strictObject({
	key: z.string(),
	target: targetSchema,
	addresses: z.array(z.string()),
	on: z.array(z.string()),
	off: z.array(z.string()),
});

export function withNewDiscipline(
	draft: WizardDraft,
	discipline: Omit<DisciplineDraft, "id">,
): WizardDraft {
	return {
		...draft,
		disciplines: [...draft.disciplines, { id: uuidV7(), ...discipline }],
	};
}

export function withoutDiscipline(draft: WizardDraft, id: string): WizardDraft {
	return {
		...draft,
		disciplines: draft.disciplines.filter((discipline) => discipline.id !== id),
		adjustments: draft.adjustments.map((adjustment) => ({
			...adjustment,
			on: adjustment.on.filter((other) => other !== id),
			off: adjustment.off.filter((other) => other !== id),
		})),
	};
}

export function withNewAdjustment(
	draft: WizardDraft,
	adjustment: Omit<AdjustmentDraft, "key">,
): WizardDraft {
	return {
		...draft,
		adjustments: [
			...draft.adjustments,
			{ key: nextAdjustmentKey(), ...adjustment },
		],
	};
}

export function withoutAdjustment(
	draft: WizardDraft,
	key: string,
): WizardDraft {
	return {
		...draft,
		adjustments: draft.adjustments.filter(
			(adjustment) => adjustment.key !== key,
		),
	};
}

export function withCleanAdjustments(draft: WizardDraft): WizardDraft {
	if (draft.adjustments.length === 0) return draft;
	const unreadTowers = draft.towers
		.filter((tower) => !towerFloors(tower.ranges, draft.numbering))
		.map((tower) => towerAddress(tower.key));
	return {
		...draft,
		adjustments: tidyAdjustments(
			draft.adjustments,
			disciplineLocations(draft),
			undefined,
			unreadTowers,
		),
	};
}

export interface CombinedDisciplines {
	disciplines: DisciplineDefaults[];
	limitReached: boolean;
}

export function combinedDisciplines(
	draft: WizardDraft,
	project: readonly DisciplineDefaults[] = [],
): CombinedDisciplines {
	const disciplines: DisciplineDefaults[] = [
		...project,
		...draft.disciplines.map(
			({ id, name, appliesEverywhere }): DisciplineDefaults => ({
				id,
				name,
				type: "extra",
				appliesEverywhere,
			}),
		),
	];
	const extras = disciplines.filter(({ type }) => type === "extra").length;
	return { disciplines, limitReached: extras >= MAX_EXTRA_DISCIPLINES };
}
