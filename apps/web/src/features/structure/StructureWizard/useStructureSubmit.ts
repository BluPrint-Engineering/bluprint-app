import type { StructureCounts } from "@bluprint/shared";
import { useEffect, useRef, useState } from "react";
import { availableUnitsOf } from "../../projects/api";
import { namesTakenOf, typologyNamesTakenOf } from "../api";
import { writeStructureDraft } from "../structureDraftStore";
import { useFinishAttempt } from "./attemptCheck";
import { buildPlan } from "./buildPlan";
import type { CatalogLoad } from "./DisciplineList";
import type { DisciplineDefaults } from "./disciplineAdjustments";
import { isRefusal } from "./isRefusal";
import type { Attempt } from "./useAttempt";
import { useAttemptCheck } from "./useAttemptCheck";
import type { DraftStorage } from "./useDraftStorage";
import type { GoToField } from "./useGoToField";
import type { PlanState } from "./usePlanPreview";
import type { WizardDraftState } from "./useWizardDraft";
import {
	firstInvalidField,
	STRUCTURE_DRAFT_VERSION,
	storeWizardDraft,
	typologyNameTakenErrors,
	validateDraft,
} from "./wizardDraft";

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

	const refusedNames = typologyNamesTakenOf(create.error);
	const appliedTaken = useRef("");
	useEffect(() => {
		if (!refusedNames) {
			appliedTaken.current = "";
			return;
		}
		const taken = refusedNames.join("\0");
		if (taken === appliedTaken.current) return;
		appliedTaken.current = taken;
		const found = typologyNameTakenErrors(draft, refusedNames);
		form.setErrors((current) => ({ ...current, ...found }));
		const first = firstInvalidField(draft, found);
		if (!first) return;
		goToField(first.section, first.id);
	}, [refusedNames, draft, goToField, form.setErrors]);

	function validate(): boolean {
		const found = validateDraft(draft, facts, existingNames);
		const first = firstInvalidField(draft, found);
		form.setErrors(found);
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
		refusedNames === undefined &&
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
