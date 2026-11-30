import type { StructureCounts } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { availableUnitsOf, projectQueryOptions } from "../../projects/api";
import {
	isBlankStructure,
	namesTakenOf,
	structureQueryOptions,
	typologyNamesTakenOf,
} from "../api";
import { writeStructureDraft } from "../structureDraftStore";
import {
	attemptOutcome,
	type CheckAction,
	useFinishAttempt,
} from "./attemptCheck";
import { buildPlan } from "./buildPlan";
import { isRefusal } from "./isRefusal";
import { type ExtendFacts, extendFacts } from "./towerNow";
import type { Attempt } from "./useAttempt";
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
	goToField: GoToField;
	allowLeaving: () => void;
}) {
	const { key, stored, staleRef } = storage;
	const { draft, facts, extend, stale } = form;
	const { submission, setSubmission, create } = attempt;
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const finish = useFinishAttempt(projectId, key);
	const [connectionMessage, setConnectionMessage] = useState(false);
	const [checkAction, setCheckAction] = useState<CheckAction>("open");
	const [openingCheck, setOpeningCheck] = useState(
		stored?.attempt !== undefined,
	);
	const [checkOnRender, setCheckOnRender] = useState(
		stored?.attempt !== undefined,
	);
	const checkStarted = useRef(false);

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

	function send(using = facts) {
		if (staleRef.current) return;
		const { typologies, locations } = buildPlan(
			draft,
			attempt.idFor,
			using,
			plan.known,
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
			{ typologies, locations },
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

	async function checkAttempt(action: CheckAction) {
		const id = attempt.firstLocationId.current;
		if (!id) return;
		setSubmission("checking");
		setCheckAction(action);
		setConnectionMessage(false);
		const outcome = await attemptOutcome(queryClient, projectId, id);
		if (outcome === "created") {
			success(buildPlan(draft, attempt.idFor, facts).counts);
			return;
		}
		if (staleRef.current) {
			setSubmission("uncertain");
			return;
		}
		setOpeningCheck(false);
		if (outcome === "unknown") {
			setConnectionMessage(action === "edit");
			setSubmission("uncertain");
			return;
		}
		let fresh: ExtendFacts | undefined;
		try {
			const [freshProject, structure] = await Promise.all([
				queryClient.fetchQuery({
					...projectQueryOptions(projectId),
					staleTime: 0,
					retry: false,
				}),
				queryClient.fetchQuery({
					...structureQueryOptions(projectId),
					staleTime: 0,
					retry: false,
				}),
			]);
			if (staleRef.current) {
				setSubmission("uncertain");
				return;
			}
			if (freshProject.status === "delivered") {
				localStorage.removeItem(key);
				allowLeaving();
				return;
			}
			const usable = extend
				? structure.towers.some((tower) => tower.id === extend.towerId)
				: isBlankStructure(structure);
			if (!usable) {
				localStorage.removeItem(key);
				allowLeaving();
				toast.info(
					extend
						? "A torre não existe mais. O rascunho foi descartado."
						: "Esta obra já tem estrutura. O rascunho foi descartado.",
				);
				void navigate({
					to: "/projects/$projectId",
					params: { projectId },
					replace: true,
				});
				return;
			}
			const freshTower = structure.towers.find(
				(each) => each.id === extend?.towerId,
			);
			if (freshTower) fresh = extendFacts(freshTower, named);
		} catch {
			setConnectionMessage(action === "edit");
			setSubmission("uncertain");
			return;
		}
		if (action === "retry") {
			const found = fresh ? validateDraft(draft, fresh, existingNames) : {};
			const first = firstInvalidField(draft, found);
			if (first === undefined) send(fresh ?? facts);
			else {
				form.setErrors(found);
				clearAttempt();
				attempt.reset();
				setSubmission("editing");
				goToField(first.section, first.id);
			}
		} else {
			clearAttempt();
			attempt.reset();
			setSubmission("editing");
			if (action === "open") form.setRestored(true);
		}
	}

	useEffect(() => {
		if (!checkOnRender || checkStarted.current) return;
		checkStarted.current = true;
		setCheckOnRender(false);
		void checkAttempt("open");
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
		checkAttempt,
		connectionMessage,
		checkAction,
		openingCheck,
		failures: { failed, names },
	};
}

export type StructureSubmit = ReturnType<typeof useStructureSubmit>;
