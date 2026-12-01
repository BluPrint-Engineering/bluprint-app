import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { startTransition, useEffect, useOptimistic, useRef } from "react";
import { useIsDesktop } from "@/lib/useIsDesktop";

const WIZARD_ROUTE = "/_authenticated/projects/$projectId/structure/new";
const WIZARD_PATH = "/projects/$projectId/structure/new";

declare module "@tanstack/react-router" {
	interface HistoryState {
		wizardStepBase?: number;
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

	function travel(delta: number) {
		return new Promise<void>((resolve) => {
			const stop = router.subscribe("onResolved", () => {
				stop();
				resolve();
			});
			router.history.go(delta);
		});
	}

	function move(target: number, push: boolean) {
		if (desktop || target === step) return;
		const base = router.state.location.state.wizardStepBase;
		const reach =
			!push && base !== undefined && target < step
				? Math.max(base, target)
				: step;
		startTransition(async () => {
			showStep(target);
			if (reach < step) await travel(reach - step);
			if (reach === target) return;
			await navigate({
				search: ({ step: _, ...rest }) =>
					target > 0 ? { ...rest, step: target + 1 } : rest,
				state: push ? { wizardStepBase: base ?? step } : {},
				replace: !push,
				resetScroll: false,
			});
		});
	}

	return {
		step,
		goTo: (target) => move(target, false),
		next: () => move(Math.min(step + 1, lastStep), true),
		back: () => move(Math.max(step - 1, 0), false),
		top,
	};
}

export function useScrollToStepTop({ step, top }: WizardStepState) {
	useEffect(() => {
		if (step > 0) top.current?.scrollIntoView?.();
	}, [step, top]);
}
