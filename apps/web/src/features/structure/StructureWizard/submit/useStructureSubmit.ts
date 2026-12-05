import type { StructureCounts } from "@bluprint/shared";
import { useEffect, useRef, useState } from "react";
import { availableUnitsOf } from "../../../projects/api";
import {
	disciplineNameTakenOf,
	isDisciplineLimitReached,
	isDisciplineRefusal,
	namesTakenOf,
	refusedDisciplineIdOf,
	typologyNamesTakenOf,
} from "../../api/errors";
import {
	type StructureDraft,
	writeStructureDraft,
} from "../../structureDraftStore";
import type { DisciplineDefaults } from "../draft/disciplineAdjustments";
import type { DraftStorage } from "../draft/useDraftStorage";
import type { WizardDraftState } from "../draft/useWizardDraft";
import {
	STRUCTURE_DRAFT_VERSION,
	storeWizardDraft,
	type WizardDraft,
} from "../draft/wizardDraftFormat";
import {
	type DraftErrors,
	disciplineLimitErrors,
	disciplineNameTakenErrors,
	firstInvalidField,
	keptDisciplineRefusals,
	typologyNameTakenErrors,
	validateDraft,
} from "../draft/wizardDraftValidation";
import { buildPlan } from "../plan/buildPlan";
import type { PlanState } from "../preview/usePlanPreview";
import type { CatalogLoad } from "../steps/DisciplineList";
import type { GoToField } from "../steps/useGoToField";
import { useFinishAttempt } from "./attemptCheck";
import { isRefusal } from "./isRefusal";
import type { Attempt } from "./useAttempt";
import { useAttemptCheck } from "./useAttemptCheck";

function refusedFields(
	draft: WizardDraft,
	error: unknown,
): DraftErrors | undefined {
	const typologies = typologyNamesTakenOf(error);
	if (typologies) return typologyNameTakenErrors(draft, typologies);
	const discipline = disciplineNameTakenOf(error);
	if (discipline !== undefined) {
		return disciplineNameTakenErrors(
			draft,
			discipline,
			refusedDisciplineIdOf(error),
		);
	}
	return isDisciplineLimitReached(error) ? disciplineLimitErrors() : undefined;
}

function useRefusedFields(
	error: unknown,
	draft: WizardDraft,
	setErrors: WizardDraftState["setErrors"],
	goToField: GoToField,
) {
	const applied = useRef<unknown>(null);
	useEffect(() => {
		if (error === applied.current) return;
		applied.current = error;
		const found = refusedFields(draft, error);
		if (!found) return;
		setErrors((current) => ({ ...current, ...found }));
		const first = firstInvalidField(draft, found);
		if (!first) return;
		goToField(first.section, first.id);
	}, [error, draft, goToField, setErrors]);
}

function submitFailures(
	submission: Attempt["submission"],
	{ error, isError }: Attempt["create"],
) {
	const names = namesTakenOf(error);
	const failed =
		submission === "editing" &&
		isError &&
		names === undefined &&
		typologyNamesTakenOf(error) === undefined &&
		!isDisciplineRefusal(error) &&
		availableUnitsOf(error) === undefined;
	return { failed, names };
}

function writeDraft(
	key: string,
	draft: WizardDraft,
	attempt?: StructureDraft["attempt"],
) {
	writeStructureDraft(key, {
		version: STRUCTURE_DRAFT_VERSION,
		draft: storeWizardDraft(draft),
		...(attempt && { attempt }),
	});
}

interface SubmitInputs {
	projectId: string;
	named: boolean;
	existingNames: string[];
	storage: DraftStorage;
	attempt: Attempt;
	form: WizardDraftState;
	plan: PlanState;
	projectDisciplines: readonly DisciplineDefaults[];
	catalogState: CatalogLoad["state"];
	goToField: GoToField;
	allowLeaving: () => void;
}

export function useStructureSubmit(inputs: SubmitInputs) {
	const { projectId, existingNames, storage, attempt, form, plan } = inputs;
	const { projectDisciplines, catalogState, goToField, allowLeaving } = inputs;
	const { key, staleRef } = storage;
	const { draft, facts, extend, stale } = form;
	const { submission, setSubmission, create } = attempt;
	const finish = useFinishAttempt(projectId, key);
	useRefusedFields(create.error, draft, form.setErrors, goToField);

	function validate(): boolean {
		const found = validateDraft(draft, facts, existingNames);
		const first = firstInvalidField(draft, found);
		form.setErrors((current) => ({
			...found,
			...keptDisciplineRefusals(current, draft, draft),
		}));
		if (first === undefined) return true;
		goToField(first.section, first.id);
		return false;
	}

	function success(counts: StructureCounts) {
		allowLeaving();
		finish(
			counts,
			extend && {
				id: extend.towerId,
				name: facts?.named ? facts.name : undefined,
			},
		);
	}

	function clearAttempt() {
		if (staleRef.current) return;
		attempt.firstLocationId.current = undefined;
		writeDraft(key, draft);
	}

	const [heldForDisciplines, setHeldForDisciplines] = useState(false);
	const needsDisciplines =
		draft.adjustments.length > 0 && catalogState !== undefined;

	function send(using = facts) {
		if (staleRef.current) return;
		if (needsDisciplines) {
			if (submission !== "editing") {
				clearAttempt();
				attempt.reset();
				setSubmission("editing");
			}
			setHeldForDisciplines(true);
			goToField("disciplines");
			return;
		}
		const { typologies, locations, disciplines } = buildPlan(
			draft,
			attempt.idFor,
			using,
			plan.known,
			projectDisciplines,
		);
		const first = locations[0];
		if (!first) return;
		attempt.firstLocationId.current = first.id;
		writeDraft(key, draft, {
			ids: Object.fromEntries(attempt.ids.current),
			firstLocationId: first.id,
		});
		form.setDirty(true);
		form.setCheckedFacts(using);
		setSubmission("sending");
		create.mutate(
			{ typologies, locations, disciplines },
			{
				onSuccess: ({ counts }) => success(counts),
				onError: (error) => {
					if (isRefusal(error)) {
						clearAttempt();
						setSubmission("editing");
					} else setSubmission("uncertain");
				},
			},
		);
	}

	function submit() {
		if (submission !== "editing" || stale || plan.blocked || !validate())
			return;
		send();
	}

	const check = useAttemptCheck({ ...inputs, success, send, clearAttempt });

	return {
		submit,
		validate,
		...check,
		failures: submitFailures(submission, create),
		disciplinesHeld: heldForDisciplines && needsDisciplines,
	};
}

export type StructureSubmit = ReturnType<typeof useStructureSubmit>;
