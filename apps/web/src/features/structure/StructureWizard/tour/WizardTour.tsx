import {
	ACTIONS,
	EVENTS,
	type EventData,
	Joyride,
	type Step,
} from "react-joyride";
import { TourPopover } from "./TourPopover";
import { type TourEvent, type TourStop, tourSelector } from "./tourStops";

const SPOTLIGHT_PADDING = 8;
const BAR_GAP = 8;
const BALLOON_ROOM = 280;

function reducedMotion() {
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// A target taller than the window leaves no room above or below it, and the balloon would sit off screen.
function fitsBeside(stop: TourStop): boolean {
	const target = document.querySelector(tourSelector(stop));
	const height = target?.getBoundingClientRect().height ?? 0;
	return height <= window.innerHeight - BALLOON_ROOM;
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
	const steps: Step[] = stops.map((stop) => ({
		target: tourSelector(stop),
		content: stop.text,
		placement: fitsBeside(stop) ? stop.placement : "center",
		...(stop.spotlightRadius && { spotlightRadius: stop.spotlightRadius }),
	}));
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
