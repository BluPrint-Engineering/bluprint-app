import type { StructureCounts } from "@bluprint/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { projectQueryOptions } from "../../../projects/api";
import { isBlankStructure, structureQueryOptions } from "../../api/structure";
import { type ExtendFacts, extendFacts } from "../draft/towerNow";
import type { DraftStorage } from "../draft/useDraftStorage";
import type { WizardDraftState } from "../draft/useWizardDraft";
import {
	firstInvalidField,
	validateDraft,
} from "../draft/wizardDraftValidation";
import { buildPlan } from "../plan/buildPlan";
import type { GoToField } from "../steps/useGoToField";
import { attemptOutcome, type CheckAction } from "./attemptCheck";
import type { Attempt } from "./useAttempt";

export function useAttemptCheck({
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
}: {
	projectId: string;
	named: boolean;
	existingNames: string[];
	storage: DraftStorage;
	attempt: Attempt;
	form: WizardDraftState;
	goToField: GoToField;
	allowLeaving: () => void;
	success: (counts: StructureCounts) => void;
	send: (using: ExtendFacts | undefined) => void;
	clearAttempt: () => void;
}) {
	const { key, stored, staleRef } = storage;
	const { draft, facts, extend } = form;
	const { setSubmission } = attempt;
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [connectionMessage, setConnectionMessage] = useState(false);
	const [checkAction, setCheckAction] = useState<CheckAction>("open");
	const [openingCheck, setOpeningCheck] = useState(
		stored?.attempt !== undefined,
	);
	const [checkOnRender, setCheckOnRender] = useState(
		stored?.attempt !== undefined,
	);
	const checkStarted = useRef(false);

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

	return { checkAttempt, connectionMessage, checkAction, openingCheck };
}
