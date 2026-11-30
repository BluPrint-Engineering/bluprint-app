import { useCallback, useEffect, useState } from "react";
import type { DraftSection } from "./wizardDraft";
import { stepOfSection, type WizardStep } from "./wizardSteps";

export type GoToField = (section: DraftSection, fieldId?: string) => void;

export function useGoToField(
	steps: readonly WizardStep[],
	goToStep: (step: number) => void,
): GoToField {
	const [reveal, setReveal] = useState<string>();

	useEffect(() => {
		if (reveal === undefined) return;
		const field = document.getElementById(reveal);
		field?.scrollIntoView?.({ block: "center" });
		field?.focus({ preventScroll: true });
		setReveal(undefined);
	}, [reveal]);

	return useCallback(
		(section, fieldId) => {
			goToStep(stepOfSection(steps, section));
			if (fieldId !== undefined) setReveal(fieldId);
		},
		[steps, goToStep],
	);
}
