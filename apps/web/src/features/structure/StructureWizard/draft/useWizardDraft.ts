import type { StructureTower } from "@bluprint/shared";
import { useEffect, useMemo, useState } from "react";
import { writeStructureDraft } from "../../structureDraftStore";
import type { Attempt } from "../submit/useAttempt";
import { type ExtendFacts, extendFacts } from "./towerNow";
import type { DraftStorage } from "./useDraftStorage";
import {
	restoreWizardDraft,
	STRUCTURE_DRAFT_VERSION,
	storeWizardDraft,
	type WizardDraft,
} from "./wizardDraftFormat";
import { withCleanRules, withEditedRules } from "./wizardDraftRules";
import { initialDraft } from "./wizardDraftStart";
import {
	type DraftErrors,
	extendConflicts,
	keptDisciplineRefusals,
	validateDraft,
} from "./wizardDraftValidation";

export type Edit = (
	update: (draft: WizardDraft) => WizardDraft,
	touched?: string,
	options?: { typing: boolean },
) => boolean;

function stillFound(
	shown: DraftErrors,
	found: DraftErrors,
	touched?: string,
): DraftErrors {
	return Object.fromEntries(
		Object.keys(shown)
			.filter((key) => key !== touched && found[key] !== undefined)
			.map((key) => [key, found[key]]),
	);
}

function revalidated(
	shown: DraftErrors,
	before: WizardDraft,
	after: WizardDraft,
	facts: ExtendFacts | undefined,
	existingNames: string[],
	touched?: string,
): DraftErrors {
	return {
		...stillFound(shown, validateDraft(after, facts, existingNames), touched),
		...keptDisciplineRefusals(shown, before, after),
	};
}

function useStaleDraft({ key, staleRef }: DraftStorage): boolean {
	const [stale, setStale] = useState(false);
	useEffect(() => {
		function changed(event: StorageEvent) {
			if (event.key === key) {
				staleRef.current = true;
				setStale(true);
			}
		}
		window.addEventListener("storage", changed);
		return () => window.removeEventListener("storage", changed);
	}, [key, staleRef]);
	return stale;
}

interface WizardDraftInputs {
	start: WizardDraft | undefined;
	tower: StructureTower | undefined;
	named: boolean;
	storage: DraftStorage;
	attempt: Attempt;
	existingNames: string[];
}

export function useWizardDraft({
	start,
	tower,
	named,
	storage,
	attempt,
	existingNames,
}: WizardDraftInputs) {
	const { key, stored, staleRef } = storage;
	const [typed, setTyped] = useState<WizardDraft>(
		() =>
			(stored && restoreWizardDraft(stored.draft, start)) ??
			start ??
			initialDraft(),
	);
	const [dirty, setDirty] = useState(stored !== undefined);
	const [restored, setRestored] = useState(
		stored !== undefined && !stored.attempt,
	);
	const stale = useStaleDraft(storage);
	const extend = typed.extend;
	const liveFacts = useMemo(
		() => (tower && extend ? extendFacts(tower, named) : undefined),
		[tower, named, extend],
	);
	const [errors, setErrors] = useState<DraftErrors>(() =>
		stored && !stored.attempt && liveFacts
			? extendConflicts(typed, liveFacts)
			: {},
	);
	const [checkedFacts, setCheckedFacts] = useState<ExtendFacts | undefined>(
		liveFacts,
	);
	const sent = attempt.submission !== "editing";
	const facts = sent ? checkedFacts : liveFacts;
	const draft = useMemo(
		() =>
			facts && typed.numbering !== facts.numbering
				? { ...typed, numbering: facts.numbering }
				: typed,
		[typed, facts],
	);
	if (!sent && liveFacts !== checkedFacts) {
		setCheckedFacts(liveFacts);
		if (liveFacts) {
			setErrors((current) => ({
				...revalidated(current, draft, draft, liveFacts, existingNames),
				...extendConflicts(draft, liveFacts),
			}));
		}
	}

	const edit: Edit = (update, touched, { typing } = { typing: false }) => {
		if (attempt.submission !== "editing" || staleRef.current) return false;
		attempt.reset();
		const edited = update(draft);
		const next = typing ? edited : withEditedRules(draft, edited);
		setTyped(next);
		writeStructureDraft(key, {
			version: STRUCTURE_DRAFT_VERSION,
			draft: storeWizardDraft(next),
		});
		setDirty(true);
		setRestored(false);
		setErrors((current) =>
			revalidated(current, draft, next, facts, existingNames, touched),
		);
		return true;
	};

	function commitRules() {
		const cleaned = withCleanRules(draft);
		if (JSON.stringify(cleaned) !== JSON.stringify(draft)) edit(() => cleaned);
	}

	function restart() {
		setTyped(start ?? initialDraft());
		setRestored(false);
		setErrors({});
	}

	return {
		draft,
		extend,
		facts,
		errors,
		setErrors,
		setCheckedFacts,
		dirty,
		setDirty,
		restored,
		setRestored,
		stale,
		edit,
		commitRules,
		restart,
	};
}

export type WizardDraftState = ReturnType<typeof useWizardDraft>;
