import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { useSessionDraft } from "@/features/auth";
import { reservationDraft } from "../../projects/api";
import { ChangeReservationDialog } from "../../projects/reservation/ChangeReservationDialog";
import { DesktopLayout } from "./DesktopLayout";
import { DiscardDraftDialog } from "./DiscardDraftDialog";
import { combinedDisciplines } from "./draft/wizardDraftDisciplines";
import { MobileLayout } from "./MobileLayout";
import type { FloorAreaInput } from "./steps/commonAreas/floorAreaInput";
import type { StepContext } from "./steps/wizardSteps";
import { BlockerAlert, CreateButton } from "./submit/CreateControls";
import { DisciplinesHeldNotice } from "./submit/DisciplinesHeldNotice";
import { TourLayer } from "./tour/TourLayer";
import {
	type StructureWizardProps,
	type StructureWizardState,
	useStructureWizard,
} from "./useStructureWizard";
import { WizardAlerts } from "./WizardAlerts";

function stepContext(
	wizard: StructureWizardState,
	{ tower, named = false }: StructureWizardProps,
	floorArea: [FloorAreaInput | undefined, (next?: FloorAreaInput) => void],
	panel: { blocker: ReactNode; createButton: ReactNode },
): StepContext {
	const { form, plan, catalog, catalogState } = wizard;
	const { draft } = form;
	const disciplines = combinedDisciplines(
		draft,
		wizard.projectDisciplines,
	).disciplines;
	return {
		draft,
		errors: form.errors,
		edit: form.edit,
		onCommit: form.commitRules,
		desktop: wizard.desktop,
		existing: wizard.existing,
		disciplines,
		catalog: { state: catalogState, retry: () => catalog.refetch() },
		roomNames: wizard.roomNames,
		unitsByRule: plan.preview.unitsByRule,
		conflicts: plan.preview.conflicts,
		previewShown: !plan.tooLarge,
		onShowPreview: wizard.showPreview,
		tower,
		named,
		floorArea: floorArea[0],
		onFloorAreaChange: floorArea[1],
		panel: {
			plan,
			facts: form.facts,
			extending: wizard.extending,
			failures: wizard.submit.failures,
			checks: wizard.checks,
			goToField: wizard.goToField,
			marks: wizard.marks,
			batch: {
				draft,
				edit: form.edit,
				disciplines,
				ready: catalogState === undefined,
			},
			...panel,
		},
	};
}

function useReservationReopen() {
	const restored = useSessionDraft("change-reservation", reservationDraft);
	return useState(restored !== undefined);
}

export function StructureWizard(props: StructureWizardProps) {
	const { project, onReopen, tourSlot } = props;
	const wizard = useStructureWizard(props);
	const { form, attempt, plan, submit, guard, extending, desktop } = wizard;
	const floorArea = useState<FloorAreaInput>();
	const [reservationOpen, setReservationOpen] = useReservationReopen();
	const reservationButton = useRef<HTMLButtonElement>(null);
	const createButtonRef = useRef<HTMLButtonElement>(null);
	const admin = project.role === "admin";
	const locked = attempt.submission !== "editing" || form.stale;

	const blocker = (
		<BlockerAlert
			plan={plan}
			admin={admin}
			reservationButton={reservationButton}
			rules={form.draft.rules}
			goToField={wizard.goToField}
			onChangeReservation={() => setReservationOpen(true)}
		/>
	);
	const createButton = (
		<CreateButton
			plan={plan}
			extending={extending}
			locked={locked}
			pending={attempt.create.isPending}
			buttonRef={createButtonRef}
			onClick={submit.submit}
		/>
	);
	const heldNotice = submit.disciplinesHeld && (
		<DisciplinesHeldNotice
			state={wizard.catalogState}
			onRetry={() => wizard.catalog.refetch()}
		/>
	);
	const context = stepContext(wizard, props, floorArea, {
		blocker,
		createButton: submit.disciplinesHeld ? (
			<div className="grid gap-(--space-3)">
				{heldNotice}
				{createButton}
			</div>
		) : (
			createButton
		),
	});

	return (
		<div className="grid gap-(--space-5)">
			<WizardAlerts
				restored={form.restored}
				stale={form.stale}
				extending={extending}
				submission={attempt.submission}
				submit={submit}
				onDiscard={guard.askToDiscard}
				onReopen={onReopen}
			/>
			{!submit.openingCheck && (
				<fieldset disabled={locked} className="min-w-0">
					{desktop ? (
						<DesktopLayout steps={wizard.steps} context={context} />
					) : (
						<MobileLayout
							steps={wizard.steps}
							wizardStep={wizard.wizardStep}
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
			<TourLayer slot={tourSlot} wizard={wizard} />
		</div>
	);
}
