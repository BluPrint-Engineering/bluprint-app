import type {
	ProjectSummary,
	StructureTower,
	Typology,
} from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { firstLoadState } from "@/lib/firstLoadState";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { disciplinesQueryOptions } from "../api/disciplines";
import { useRoomNames } from "../api/rooms";
import { typologiesQueryOptions } from "../api/typologies";
import type { DisciplineDefaults } from "./draft/disciplineAdjustments";
import { useDraftStorage } from "./draft/useDraftStorage";
import { useWizardDraft } from "./draft/useWizardDraft";
import type { WizardDraft } from "./draft/wizardDraftFormat";
import { usePreviewMarks } from "./preview/Preview";
import { PREVIEW_ID } from "./preview/PreviewPanel";
import { useLocationCheck } from "./preview/useLocationCheck";
import { usePlanPreview } from "./preview/usePlanPreview";
import { useGoToField } from "./steps/useGoToField";
import { useScrollToStepTop, useWizardStep } from "./steps/useWizardStep";
import { wizardSteps } from "./steps/wizardSteps";
import { useAttempt } from "./submit/useAttempt";
import { useStructureSubmit } from "./submit/useStructureSubmit";
import { useLeaveGuard } from "./useLeaveGuard";

const NO_TYPOLOGIES: readonly Typology[] = [];
const NO_DISCIPLINES: readonly DisciplineDefaults[] = [];

function useWizardCatalog(projectId: string) {
	const typologies = useQuery(typologiesQueryOptions(projectId));
	const roomNames = useRoomNames(projectId);
	const catalog = useQuery({
		...disciplinesQueryOptions(projectId),
		refetchOnMount: "always",
	});
	const existing = typologies.data?.typologies ?? NO_TYPOLOGIES;
	return {
		roomNames,
		catalog,
		catalogState: catalog.data ? undefined : firstLoadState(catalog),
		projectDisciplines: catalog.data?.items ?? NO_DISCIPLINES,
		existing,
		existingNames: existing.map((typology) => typology.name),
	};
}

export interface StructureWizardProps {
	project: ProjectSummary;
	start?: WizardDraft;
	tower?: StructureTower;
	named?: boolean;
	onReopen: () => void;
}

export function useStructureWizard({
	project,
	start,
	tower,
	named = false,
}: StructureWizardProps) {
	const desktop = useIsDesktop();
	const loaded = useWizardCatalog(project.id);
	const { existing, existingNames, projectDisciplines } = loaded;
	const storage = useDraftStorage(project.id, start?.extend?.towerId);
	const attempt = useAttempt(project.id, storage);
	const form = useWizardDraft({
		start,
		tower,
		named,
		storage,
		attempt,
		existingNames,
	});
	const { draft, facts } = form;
	const extending = form.extend !== undefined;
	const steps = wizardSteps(extending);
	const wizardStep = useWizardStep(steps.length - 1);
	const goToField = useGoToField(steps, wizardStep.goTo);
	useScrollToStepTop(wizardStep);
	const showPreview = useCallback(() => {
		if (desktop) {
			document
				.getElementById(PREVIEW_ID)
				?.scrollIntoView?.({ block: "center" });
		} else {
			wizardStep.goTo(steps.length - 1);
		}
	}, [desktop, wizardStep, steps.length]);
	const guard = useLeaveGuard({
		dirty: form.dirty,
		setDirty: form.setDirty,
		storage,
		extending,
		onDiscardInPlace: () => {
			attempt.create.reset();
			form.restart();
		},
	});
	const plan = usePlanPreview({
		projectId: project.id,
		draft,
		facts,
		existing,
		createError: attempt.create.error,
		extending,
		projectDisciplines,
	});
	const marks = usePreviewMarks(plan.preview.disciplineLocations);
	const checks = useLocationCheck({
		plan: plan.preview,
		draft,
		existing,
		projectDisciplines,
		named,
		onPreview: desktop || wizardStep.step === steps.length - 1,
	});
	const submit = useStructureSubmit({
		projectId: project.id,
		named,
		existingNames,
		storage,
		attempt,
		form,
		plan,
		projectDisciplines,
		catalogState: loaded.catalogState,
		goToField,
		allowLeaving: guard.allowLeaving,
	});
	return {
		...loaded,
		desktop,
		attempt,
		form,
		extending,
		steps,
		wizardStep,
		goToField,
		showPreview,
		guard,
		plan,
		marks,
		checks,
		submit,
	};
}

export type StructureWizardState = ReturnType<typeof useStructureWizard>;
