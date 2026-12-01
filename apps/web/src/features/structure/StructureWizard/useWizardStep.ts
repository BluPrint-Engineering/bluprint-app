import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { startTransition, useEffect, useOptimistic, useRef } from "react";
import { useIsDesktop } from "@/lib/useIsDesktop";

const WIZARD_ROUTE = "/_authenticated/projects/$projectId/structure/new";
const WIZARD_PATH = "/projects/$projectId/structure/new";

declare module "@tanstack/react-router" {
	interface HistoryState {
		wizardStepFrom?: number;
	}
}

export interface WizardStepState {
	step: number;
	goTo: (step: number) => void;
	next: () => void;
	back: () => void;
	top: React.RefObject<HTMLDivElement | null>;
}

export function useWizardStep(lastStep: number): WizardStepState {
	const desktop = useIsDesktop();
	const router = useRouter();
	const navigate = useNavigate({ from: WIZARD_PATH });
	const requested = useSearch({
		from: WIZARD_ROUTE,
		select: ({ step }) => step,
	});
	const inAddress =
		!desktop && requested !== undefined && requested <= lastStep + 1
			? requested - 1
			: 0;
	const [step, showStep] = useOptimistic(inAddress);
	const top = useRef<HTMLDivElement>(null);

	function move(target: number, push: boolean) {
		if (desktop || target === step) return;
		startTransition(async () => {
			showStep(target);
			await navigate({
				search: ({ step: _, ...rest }) =>
					target > 0 ? { ...rest, step: target + 1 } : rest,
				state: push ? { wizardStepFrom: step } : {},
				replace: !push,
				resetScroll: false,
			});
		});
	}

	return {
		step,
		goTo: (target) => move(target, false),
		next: () => move(Math.min(step + 1, lastStep), true),
		back: () => {
			if (step === 0) return;
			if (router.state.location.state.wizardStepFrom === step - 1) {
				router.history.back();
			} else {
				move(step - 1, false);
			}
		},
		top,
	};
}

export function useScrollToStepTop({ step, top }: WizardStepState) {
	useEffect(() => {
		if (step > 0) top.current?.scrollIntoView?.();
	}, [step, top]);
}
