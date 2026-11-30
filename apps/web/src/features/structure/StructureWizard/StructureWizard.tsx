import type {
	ProjectSummary,
	StructureTower,
	Typology,
} from "@bluprint/shared";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useSessionDraft } from "@/features/auth";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { reservationDraft } from "../../projects/api";
import { ChangeReservationDialog } from "../../projects/components/ChangeReservationDialog";
import { typologiesQueryOptions, useRoomNames } from "../api";
import {
	CheckingStatus,
	StaleDraftAlert,
	UncertainAlert,
} from "./AttemptAlerts";
import type { FloorAreaInput } from "./CommonAreasStep";
import { BlockerAlert, CreateButton } from "./CreateControls";
import { DesktopLayout } from "./DesktopLayout";
import { DiscardDraftDialog } from "./DiscardDraftDialog";
import { MobileLayout } from "./MobileLayout";
import { useAttempt } from "./useAttempt";
import { useDraftStorage } from "./useDraftStorage";
import { useGoToField } from "./useGoToField";
import { useLeaveGuard } from "./useLeaveGuard";
import { usePlanPreview } from "./usePlanPreview";
import { useStructureSubmit } from "./useStructureSubmit";
import { useWizardDraft } from "./useWizardDraft";
import { useScrollToStepTop, useWizardStep } from "./useWizardStep";
import type { WizardDraft } from "./wizardDraft";
import { type StepContext, wizardSteps } from "./wizardSteps";

const NO_TYPOLOGIES: readonly Typology[] = [];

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
	});
	const submit = useStructureSubmit({
		projectId: project.id,
		named,
		existingNames,
		storage,
		attempt,
		form,
		plan,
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
	const context: StepContext = {
		draft,
		errors: form.errors,
		edit: form.edit,
		onCommit: form.commitRules,
		desktop,
		existing,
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
			blocker,
			createButton,
		},
	};

	return (
		<div className="grid gap-(--space-5)">
			{form.restored && !stale && (
				<Alert>
					<AlertTitle>Rascunho restaurado</AlertTitle>
					<AlertDescription>
						O que você montou continua aqui até{" "}
						{extending ? "adicionar os andares" : "criar a estrutura"} ou
						descartar.{" "}
						<button
							type="button"
							className="underline"
							onClick={guard.askToDiscard}
						>
							Descartar rascunho
						</button>
					</AlertDescription>
				</Alert>
			)}
			{stale && (
				<StaleDraftAlert
					waiting={submission === "sending" || submission === "checking"}
					onLoad={onReopen}
				/>
			)}
			{!stale && submit.openingCheck && submission === "checking" && (
				<CheckingStatus extending={extending} />
			)}
			{!stale &&
				(submission === "uncertain" ||
					(submission === "checking" && !submit.openingCheck)) && (
					<UncertainAlert
						checking={
							submission === "checking" ? submit.checkAction : undefined
						}
						noConnection={submit.connectionMessage}
						onRetry={() => void submit.checkAttempt("retry")}
						onEdit={() => void submit.checkAttempt("edit")}
					/>
				)}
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
							blocker={blocker}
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
