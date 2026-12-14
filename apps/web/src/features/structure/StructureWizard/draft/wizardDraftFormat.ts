import {
	type TypologyLocationType,
	typologyLocationTypes,
} from "@bluprint/shared";
import { z } from "zod";
import type { AssignmentRule } from "./assignmentRules";
import type { Numbering, RangeDraft } from "./floorRanges";
import {
	type AdjustmentDraft,
	adjustmentSchema,
	type DisciplineDraft,
	disciplineSchema,
} from "./wizardDraftDisciplines";
import { reserveStoredKeys } from "./wizardDraftKeys";
import { withCleanRules } from "./wizardDraftRules";

export interface TypologyDraft {
	key: string;
	name: string;
	rooms: string[];
	locationType: TypologyLocationType;
}

export type RuleDraft = AssignmentRule;

export interface TowerDraft {
	key: string;
	name: string;
	ranges: RangeDraft[];
	ground: boolean;
	basements: number;
	hall: boolean;
	entranceTypology: string | null;
	hallTypology: string | null;
}

export interface AreaDraft {
	key: string;
	name: string;
	typology: string | null;
}

export type AreaFloor =
	| { kind: "numbered"; number: number }
	| { kind: "ground" }
	| { kind: "basement"; depth: number };

export interface TowerAreaDraft extends AreaDraft {
	towers: "all" | string[];
}

export interface FloorAreaDraft {
	key: string;
	tower: string;
	floor: AreaFloor;
	name: string;
	typology: string | null;
}

export interface ExtendDraft {
	towerId: string;
}

export interface WizardDraft {
	extend?: ExtendDraft;
	towers: TowerDraft[];
	numbering: Numbering;
	projectAreas: AreaDraft[];
	towerAreas: TowerAreaDraft[];
	floorAreas: FloorAreaDraft[];
	typologies: TypologyDraft[];
	rules: RuleDraft[];
	disciplines: DisciplineDraft[];
	adjustments: AdjustmentDraft[];
}

export const MAX_BASEMENTS = 9;

export const STRUCTURE_DRAFT_VERSION = 8;

const typologyKeySchema = z.string().nullable();
const rangeSchema = z.strictObject({
	key: z.string(),
	first: z.string(),
	last: z.string(),
	finals: z.string(),
	noUnits: z.boolean(),
});
const towerSchema = z.strictObject({
	key: z.string(),
	name: z.string(),
	ranges: z.array(rangeSchema).min(1),
	ground: z.boolean(),
	basements: z.number().int().min(0).max(MAX_BASEMENTS),
	hall: z.boolean(),
	entranceTypology: typologyKeySchema,
	hallTypology: typologyKeySchema,
});
const areaSchema = z.strictObject({
	key: z.string(),
	name: z.string(),
	typology: typologyKeySchema,
});
const areaFloorSchema = z.discriminatedUnion("kind", [
	z.strictObject({
		kind: z.literal("numbered"),
		number: z.number().int().min(1),
	}),
	z.strictObject({ kind: z.literal("ground") }),
	z.strictObject({
		kind: z.literal("basement"),
		depth: z.number().int().min(1).max(MAX_BASEMENTS),
	}),
]);

const towerAreaSchema = z.strictObject({
	key: z.string(),
	name: z.string(),
	typology: typologyKeySchema,
	towers: z.union([z.literal("all"), z.array(z.string())]),
});
const floorAreaSchema = z.strictObject({
	key: z.string(),
	tower: z.string(),
	floor: areaFloorSchema,
	name: z.string(),
	typology: typologyKeySchema,
});
const typologySchema = z.strictObject({
	key: z.string(),
	name: z.string(),
	rooms: z.array(z.string()),
	locationType: z.enum(typologyLocationTypes),
});
const ruleSchema = z.strictObject({
	key: z.string(),
	towers: z.array(z.string()),
	finals: z.union([z.literal("all"), z.array(z.number().int().min(1))]),
	fromFloor: z.number().int().nullable(),
	toFloor: z.number().int().nullable(),
	typology: z.string(),
});
export const storedWizardDraftSchema = z.strictObject({
	towers: z.array(towerSchema).min(1),
	numbering: z.enum(["digits", "letters"]),
	projectAreas: z.array(areaSchema),
	towerAreas: z.array(towerAreaSchema),
	floorAreas: z.array(floorAreaSchema),
	typologies: z.array(typologySchema),
	rules: z.array(ruleSchema),
	disciplines: z.array(disciplineSchema),
	adjustments: z.array(adjustmentSchema),
});
export type StoredWizardDraft = z.infer<typeof storedWizardDraftSchema>;

export function storeWizardDraft(draft: WizardDraft): StoredWizardDraft {
	return {
		towers: draft.towers.map((tower) => ({
			...tower,
			name: draft.extend ? "" : tower.name,
		})),
		numbering: draft.numbering,
		projectAreas: draft.projectAreas,
		towerAreas: draft.towerAreas,
		floorAreas: draft.floorAreas,
		typologies: draft.typologies,
		rules: draft.rules,
		disciplines: draft.disciplines,
		adjustments: draft.adjustments,
	};
}

export function restoreWizardDraft(
	stored: StoredWizardDraft,
	start?: WizardDraft,
): WizardDraft {
	const towers = start?.extend
		? stored.towers.map((tower) => ({
				...tower,
				name: start.towers[0]?.name ?? "",
			}))
		: stored.towers;
	reserveStoredKeys(
		towers,
		stored.typologies,
		stored.rules,
		[...stored.projectAreas, ...stored.towerAreas],
		stored.adjustments,
	);
	return withCleanRules({
		...stored,
		towers,
		...(start?.extend
			? { extend: start.extend, numbering: start.numbering }
			: {}),
	});
}
