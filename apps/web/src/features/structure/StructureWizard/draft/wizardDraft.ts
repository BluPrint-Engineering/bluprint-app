export { FLOOR_HALL } from "../plan/planAreas";
export type { Numbering, RangeDraft } from "./floorRanges";
export {
	type AdjustmentDraft,
	type AdjustmentTarget,
	type CombinedDisciplines,
	combinedDisciplines,
	type DisciplineDraft,
	withCleanAdjustments,
	withNewAdjustment,
	withNewDiscipline,
	withoutAdjustment,
	withoutDiscipline,
} from "./wizardDraftDisciplines";
export {
	type NumberingChange,
	nextTowerName,
	towerLabel,
	typologyLimitReached,
	withCopiedTypology,
	withNewRange,
	withNewTypology,
	withNumbering,
	withoutRange,
	withoutTypology,
	withRange,
	withTowerCount,
} from "./wizardDraftEdits";
export {
	type AreaDraft,
	type ExtendDraft,
	type FloorAreaDraft,
	type RuleDraft,
	restoreWizardDraft,
	STRUCTURE_DRAFT_VERSION,
	type StoredWizardDraft,
	storedWizardDraftSchema,
	storeWizardDraft,
	type TowerDraft,
	type TypologyDraft,
	type WizardDraft,
} from "./wizardDraftFormat";
export {
	towerShapes,
	withCleanRules,
	withEditedRules,
	withNewRule,
} from "./wizardDraftRules";
export {
	extendedDraft,
	FIRST_TYPOLOGY_NAME,
	initialDraft,
	newRange,
	SINGLE_TOWER_NAME,
	topFloorHasHall,
} from "./wizardDraftStart";

export {
	type DraftErrors,
	type DraftSection,
	extendConflicts,
	type FloorAreaProblem,
	firstInvalidField,
	floorAreaFieldId,
	floorAreaProblem,
	listedFloorAreas,
	type RuleField,
	rangeFieldId,
	rangeOverlapId,
	ruleErrors,
	ruleFieldId,
	type TowerField,
	towerFieldId,
	typologyFieldId,
	typologyNameTakenErrors,
	validateDraft,
} from "./wizardDraftValidation";
