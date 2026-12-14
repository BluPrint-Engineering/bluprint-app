import { useCallback, useEffect, useState } from "react";
import { PREVIEW_TITLE_ID } from "./preview/PreviewPanel";
import type { LocationChecks } from "./preview/useLocationCheck";
import type { WizardStepState } from "./steps/useWizardStep";

export function useShowPreview(
	desktop: boolean,
	wizardStep: WizardStepState,
	stepCount: number,
	checks: LocationChecks,
) {
	const [wanted, setWanted] = useState(false);
	const onPreview = desktop || wizardStep.step === stepCount - 1;
	const checking = checks.current !== undefined;

	useEffect(() => {
		if (!wanted || !onPreview || checking) return;
		const frame = requestAnimationFrame(() => {
			const title = document.getElementById(PREVIEW_TITLE_ID);
			title?.scrollIntoView?.({ block: "center" });
			title?.focus({ preventScroll: true });
			setWanted(false);
		});
		return () => cancelAnimationFrame(frame);
	}, [wanted, onPreview, checking]);

	return useCallback(() => {
		checks.close();
		if (!desktop) wizardStep.goTo(stepCount - 1);
		setWanted(true);
	}, [checks, desktop, wizardStep, stepCount]);
}
