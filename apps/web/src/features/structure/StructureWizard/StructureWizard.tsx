import type {
	ProjectSummary,
	StructureTower,
	Typology,
} from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useSessionDraft } from "@/features/auth";
import { firstLoadState } from "@/lib/firstLoadState";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { reservationDraft } from "../../projects/api";
import { ChangeReservationDialog } from "../../projects/reservation/ChangeReservationDialog";
import { disciplinesQueryOptions } from "../api/disciplines";
import { useRoomNames } from "../api/rooms";
import { typologiesQueryOptions } from "../api/typologies";
import {
	SectionFailure,
	SectionSkeleton,
} from "../ConfigurationSections/SectionLoad";
import { DesktopLayout } from "./DesktopLayout";
import { DiscardDraftDialog } from "./DiscardDraftDialog";
import type { DisciplineDefaults } from "./draft/disciplineAdjustments";
import { useDraftStorage } from "./draft/useDraftStorage";
import { useWizardDraft } from "./draft/useWizardDraft";
import { combinedDisciplines } from "./draft/wizardDraftDisciplines";
import type { WizardDraft } from "./draft/wizardDraftFormat";
import { MobileLayout } from "./MobileLayout";
import { usePreviewMarks } from "./preview/Preview";
import { useLocationCheck } from "./preview/useLocationCheck";
import { usePlanPreview } from "./preview/usePlanPreview";
import type { FloorAreaInput } from "./steps/commonAreas/floorAreaInput";
import { useGoToField } from "./steps/useGoToField";
import { useScrollToStepTop, useWizardStep } from "./steps/useWizardStep";
import { type StepContext, wizardSteps } from "./steps/wizardSteps";
import { BlockerAlert, CreateButton } from "./submit/CreateControls";
import { useAttempt } from "./submit/useAttempt";
import { useStructureSubmit } from "./submit/useStructureSubmit";
import { useLeaveGuard } from "./useLeaveGuard";
import { WizardAlerts } from "./WizardAlerts";

const NO_TYPOLOGIES: readonly Typology[] = [];
const NO_DISCIPLINES: readonly DisciplineDefaults[] = [];

export function StructureWizard({
	project,
	start,
	tower,
	named = false,
	onReopen,
}: {
	project: ProjectSummary;
	start?: WizardDraft;
	tower?: StructureTower;
	named?: boolean;
	onReopen: () => void;
}) {
	const desktop = useIsDesktop();
	const typologies = useQuery(typologiesQueryOptions(project.id));
	const roomNames = useRoomNames(project.id);
	const catalog = useQuery({
		...disciplinesQueryOptions(project.id),
		refetchOnMount: "always",
	});
	const catalogState = catalog.data ? undefined : firstLoadState(catalog);
	const projectDisciplines = catalog.data?.items ?? NO_DISCIPLINES;
	const existing = typologies.data?.typologies ?? NO_TYPOLOGIES;
	const existingNames = existing.map((typology) => typology.name);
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
	const { draft, extend, facts, stale } = form;
	const { submission, create } = attempt;
	const extending = extend !== undefined;
	const steps = wizardSteps(extending);
	const wizardStep = useWizardStep(steps.length - 1);
	const goToField = useGoToField(steps, wizardStep.goTo);
	useScrollToStepTop(wizardStep);
	const guard = useLeaveGuard({
		dirty: form.dirty,
		setDirty: form.setDirty,
		storage,
		extending,
		onDiscardInPlace: () => {
			create.reset();
			form.restart();
		},
	});
	const plan = usePlanPreview({
		projectId: project.id,
		draft,
		facts,
		existing,
		createError: create.error,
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
		catalogState,
		goToField,
		allowLeaving: guard.allowLeaving,
	});

	const [floorArea, setFloorArea] = useState<FloorAreaInput>();
	const restoredReservation = useSessionDraft(
		"change-reservation",
		reservationDraft,
	);
	const [reservationOpen, setReservationOpen] = useState(
		restoredReservation !== undefined,
	);
	const reservationButton = useRef<HTMLButtonElement>(null);
	const createButtonRef = useRef<HTMLButtonElement>(null);
	const admin = project.role === "admin";
	const locked = submission !== "editing" || stale;

	const blocker = (
		<BlockerAlert
			plan={plan}
			admin={admin}
			reservationButton={reservationButton}
			goToField={goToField}
			onChangeReservation={() => setReservationOpen(true)}
		/>
	);
	const createButton = (
		<CreateButton
			plan={plan}
			extending={extending}
			locked={locked}
			pending={create.isPending}
			buttonRef={createButtonRef}
			onClick={submit.submit}
		/>
	);
	const heldNotice =
		submit.disciplinesHeld &&
		(catalogState === "loading" ? (
			<SectionSkeleton label="Carregando disciplinas" />
		) : (
			catalogState !== undefined && (
				<SectionFailure
					state={catalogState}
					what="as disciplinas"
					onRetry={() => catalog.refetch()}
				/>
			)
		));
	const disciplines = combinedDisciplines(
		draft,
		projectDisciplines,
	).disciplines;
	const context: StepContext = {
		draft,
		errors: form.errors,
		edit: form.edit,
		onCommit: form.commitRules,
		desktop,
		existing,
		disciplines,
		catalog: {
			state: catalogState,
			retry: () => catalog.refetch(),
		},
		roomNames,
		unitsByRule: plan.preview.unitsByRule,
		tower,
		named,
		floorArea,
		onFloorAreaChange: setFloorArea,
		panel: {
			plan,
			facts,
			extending,
			failures: submit.failures,
			checks,
			goToField,
			marks,
			batch: {
				draft,
				edit: form.edit,
				disciplines,
				ready: catalogState === undefined,
			},
			blocker,
			createButton: heldNotice ? (
				<div className="grid gap-(--space-3)">
					{heldNotice}
					{createButton}
				</div>
			) : (
				createButton
			),
		},
	};

	return (
		<div className="grid gap-(--space-5)">
			<WizardAlerts
				restored={form.restored}
				stale={stale}
				extending={extending}
				submission={submission}
				submit={submit}
				onDiscard={guard.askToDiscard}
				onReopen={onReopen}
			/>
			{!submit.openingCheck && (
				<fieldset disabled={locked} className="min-w-0">
					{desktop ? (
						<DesktopLayout steps={steps} context={context} />
					) : (
						<MobileLayout
							steps={steps}
							wizardStep={wizardStep}
							context={context}
							locked={locked}
							validate={submit.validate}
							blocker={
								<>
									{blocker}
									{heldNotice}
								</>
							}
							createButton={createButton}
						/>
					)}
				</fieldset>
			)}
			{admin && (
				<ChangeReservationDialog
					project={project}
					open={reservationOpen}
					onOpenChange={setReservationOpen}
					returnFocus={plan.blocked ? reservationButton : createButtonRef}
					onSaved={plan.refetchUnits}
				/>
			)}
			<DiscardDraftDialog {...guard.dialog} />
		</div>
	);
}
