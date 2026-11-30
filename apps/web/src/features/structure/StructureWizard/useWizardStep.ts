import { useEffect, useRef, useState } from "react";

export interface WizardStepState {
	step: number;
	goTo: (step: number) => void;
	next: () => void;
	back: () => void;
	top: React.RefObject<HTMLDivElement | null>;
}

export function useWizardStep(lastStep: number): WizardStepState {
	const [step, setStep] = useState(0);
	const top = useRef<HTMLDivElement>(null);
	return {
		step,
		goTo: setStep,
		next: () => setStep(Math.min(step + 1, lastStep)),
		back: () => setStep(Math.max(step - 1, 0)),
		top,
	};
}

export function useScrollToStepTop({ step, top }: WizardStepState) {
	useEffect(() => {
		if (step > 0) top.current?.scrollIntoView?.();
	}, [step, top]);
}
