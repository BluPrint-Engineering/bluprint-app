import { useEffect } from "react";
import {
	ACTIONS,
	EVENTS,
	type EventData,
	Joyride,
	type Step,
} from "react-joyride";
import { TourPopover } from "./TourPopover";
import { tallTargetAnchor } from "./tourAnchor";
import { type TourEvent, type TourStop, tourSelector } from "./tourStops";
import { useScrollRescue } from "./useScrollRescue";

const SPOTLIGHT_PADDING = 8;
const BAR_GAP = 8;

function reducedMotion() {
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function stepOf(stop: TourStop): Step {
	const selector = tourSelector(stop);
	const anchor = tallTargetAnchor(stop);
	const base: Step = {
		target: selector,
		content: stop.text,
		placement: stop.placement,
		...(stop.spotlightRadius && { spotlightRadius: stop.spotlightRadius }),
	};
	return anchor ? { ...base, target: anchor, spotlightTarget: selector } : base;
}

function bottomClearance(desktop: boolean) {
	if (desktop) return BAR_GAP;
	const bar = parseFloat(
		getComputedStyle(document.documentElement).getPropertyValue(
			"--bottom-bar-height",
		),
	);
	const viewport = window.visualViewport;
	const covered = viewport
		? window.innerHeight - viewport.offsetTop - viewport.height
		: 0;
	return (Number.isNaN(bar) ? 0 : bar) + Math.max(covered, 0) + BAR_GAP;
}

// While a tour runs, sticky bars above its targets stop sticking: the veil sits over them, so a target scrolled under one reads as the spotlight framing the bar.
function useTourRunning(run: boolean) {
	useEffect(() => {
		if (!run) return;
		const root = document.documentElement;
		root.dataset.tourRunning = "";
		return () => {
			delete root.dataset.tourRunning;
		};
	}, [run]);
}

function toTourEvent({ type, action, index }: EventData): TourEvent | null {
	if (type === EVENTS.TARGET_NOT_FOUND) return { kind: "missing", index };
	if (type === EVENTS.TOUR_END && action === ACTIONS.SKIP) {
		return { kind: "skip", index };
	}
	if (type !== EVENTS.STEP_AFTER) return null;
	if (action === ACTIONS.NEXT) return { kind: "next", index };
	if (action === ACTIONS.PREV) return { kind: "prev", index };
	if (action === ACTIONS.CLOSE) return { kind: "close", index };
	if (action === ACTIONS.SKIP) return { kind: "skip", index };
	return null;
}

export function WizardTour({
	stops,
	index,
	run,
	desktop,
	onEvent,
}: {
	stops: readonly TourStop[];
	index: number;
	run: boolean;
	desktop: boolean;
	onEvent: (event: TourEvent) => void;
}) {
	const steps: Step[] = stops.map(stepOf);
	useScrollRescue(steps, index, run);
	useTourRunning(run);
	const clearance = bottomClearance(desktop);
	return (
		<Joyride
			run={run}
			steps={steps}
			stepIndex={index}
			continuous
			onEvent={(event) => {
				const translated = toTourEvent(event);
				if (translated) onEvent(translated);
			}}
			tooltipComponent={TourPopover}
			locale={{
				back: "Voltar",
				next: "Próximo",
				last: "Entendi",
				skip: "Pular",
			}}
			options={{
				skipBeacon: true,
				overlayClickAction: false,
				dismissKeyAction: "close",
				blockTargetInteraction: true,
				spotlightPadding: SPOTLIGHT_PADDING,
				scrollOffset: desktop ? 120 : 24,
				scrollDuration: reducedMotion() ? 0 : 300,
				targetWaitTimeout: 1000,
				overlayColor: "rgb(8 24 48 / 0.55)",
				zIndex: 60,
			}}
			styles={{
				spotlight: {
					stroke: "var(--primary)",
					strokeWidth: 2,
				},
			}}
			floatingOptions={{
				hideArrow: false,
				shiftOptions: {
					padding: { top: 8, left: 16, right: 16, bottom: clearance },
				},
				flipOptions: { padding: { top: 8, bottom: clearance } },
			}}
		/>
	);
}
