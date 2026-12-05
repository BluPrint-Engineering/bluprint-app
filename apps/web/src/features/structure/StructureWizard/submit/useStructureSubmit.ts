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
import { writeStructureDraft } from "../../structureDraftStore";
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

export function useStructureSubmit({
	projectId,
	named,
	existingNames,
	storage,
	attempt,
	form,
	plan,
	projectDisciplines,
	catalogState,
	goToField,
	allowLeaving,
}: {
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
}) {
	const { key, staleRef } = storage;
	const { draft, facts, extend, stale } = form;
	const { submission, setSubmission, create } = attempt;
	const finish = useFinishAttempt(projectId, key);

	const applied = useRef<unknown>(null);
	useEffect(() => {
		if (create.error === applied.current) return;
		applied.current = create.error;
		const found = refusedFields(draft, create.error);
		if (!found) return;
		form.setErrors((current) => ({ ...current, ...found }));
		const first = firstInvalidField(draft, found);
		if (!first) return;
		goToField(first.section, first.id);
	}, [create.error, draft, goToField, form.setErrors]);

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
		writeStructureDraft(key, {
			version: STRUCTURE_DRAFT_VERSION,
			draft: storeWizardDraft(draft),
		});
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
		writeStructureDraft(key, {
			version: STRUCTURE_DRAFT_VERSION,
			draft: storeWizardDraft(draft),
			attempt: {
				ids: Object.fromEntries(attempt.ids.current),
				firstLocationId: first.id,
			},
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

	const check = useAttemptCheck({
		projectId,
		named,
		existingNames,
		storage,
		attempt,
		form,
		goToField,
		allowLeaving,
		success,
		send,
		clearAttempt,
	});

	const names = namesTakenOf(create.error);
	const failed =
		submission === "editing" &&
		create.isError &&
		names === undefined &&
		typologyNamesTakenOf(create.error) === undefined &&
		!isDisciplineRefusal(create.error) &&
		availableUnitsOf(create.error) === undefined;

	return {
		submit,
		validate,
		...check,
		failures: { failed, names },
		disciplinesHeld: heldForDisciplines && needsDisciplines,
	};
}

export type StructureSubmit = ReturnType<typeof useStructureSubmit>;
