import { TUTORIAL_CHAPTERS, type TutorialChapter } from "@bluprint/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { ACTIONS, EVENTS, type EventData } from "react-joyride";
import { useTutorialSeen } from "../../api/tutorial";
import { dueChapter } from "./dueChapter";
import {
	chapterOfSection,
	stopsFor,
	type TourLayout,
	type TourSection,
	type TourStop,
	tourSelector,
} from "./tourStops";
import { useBlockingLayer } from "./useBlockingLayer";
import { useReachedSection } from "./useReachedSection";

// react-joyride focuses its primary button 100 ms after a step opens and restores the previous focus when it unmounts, later than our effect.
const FOCUS_DELAY_MS = 250;

interface Run {
	chapter: TutorialChapter;
	stops: readonly TourStop[];
	index: number;
}

export function useWizardTour({
	desktop,
	extending,
	mobileStep,
	checking,
}: {
	desktop: boolean;
	extending: boolean;
	mobileStep: TourSection;
	checking: boolean;
}) {
	const layout: TourLayout = desktop ? "desktop" : "mobile";
	const seen = useTutorialSeen();
	const blocked = useBlockingLayer() || checking;
	const [run, setRun] = useState<Run | null>(null);
	const reached = useReachedSection(desktop && run === null);
	const chapter = chapterOfSection(desktop ? reached : mobileStep);
	const button = useRef<HTMLButtonElement>(null);
	const returnFocus = useRef(false);
	const { mark } = seen;

	const open = useCallback(
		(opening: TutorialChapter) => {
			const stops = stopsFor(opening, layout, extending).filter(
				(stop) => document.querySelector(tourSelector(stop)) !== null,
			);
			if (stops.length === 0) return;
			if (document.activeElement instanceof HTMLElement)
				document.activeElement.blur();
			setRun({ chapter: opening, stops, index: 0 });
		},
		[layout, extending],
	);

	const due = dueChapter({
		ready: seen.ready,
		seen: seen.chapters,
		chapter,
		layout,
		extending,
	});
	useEffect(() => {
		if (due && !run && !blocked) open(due);
	}, [due, run, blocked, open]);

	useEffect(() => {
		if (run || !returnFocus.current) return;
		returnFocus.current = false;
		const timer = setTimeout(() => button.current?.focus(), FOCUS_DELAY_MS);
		return () => clearTimeout(timer);
	}, [run]);

	const end = useCallback(
		(marked: readonly TutorialChapter[]) => {
			mark(marked);
			returnFocus.current = true;
			setRun(null);
		},
		[mark],
	);

	const onEvent = useCallback(
		({ type, action, index }: EventData) => {
			if (!run) return;
			const last = index >= run.stops.length - 1;
			if (type === EVENTS.TARGET_NOT_FOUND) {
				if (last) end([run.chapter]);
				else setRun({ ...run, index: index + 1 });
				return;
			}
			if (type === EVENTS.TOUR_END && action === ACTIONS.SKIP) {
				end(TUTORIAL_CHAPTERS);
				return;
			}
			if (type !== EVENTS.STEP_AFTER) return;
			if (action === ACTIONS.NEXT) {
				if (last) end([run.chapter]);
				else setRun({ ...run, index: index + 1 });
			} else if (action === ACTIONS.PREV) {
				setRun({ ...run, index: Math.max(index - 1, 0) });
			} else if (action === ACTIONS.CLOSE || action === ACTIONS.SKIP) {
				end(TUTORIAL_CHAPTERS);
			}
		},
		[run, end],
	);

	useEffect(() => {
		if (!run || blocked) return;
		function onArrow(event: KeyboardEvent) {
			if (event.altKey || event.ctrlKey || event.metaKey) return;
			if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
			document
				.querySelector<HTMLElement>(
					`[data-tour-layer] [data-action="${
						event.key === "ArrowRight" ? "primary" : "back"
					}"]`,
				)
				?.click();
		}
		document.addEventListener("keydown", onArrow);
		return () => document.removeEventListener("keydown", onArrow);
	}, [run, blocked]);

	return {
		run: run && { stops: run.stops, index: run.index, active: !blocked },
		onEvent,
		button: {
			ref: button,
			visible: stopsFor(chapter, layout, extending).length > 0,
			open: () => open(chapter),
		},
	};
}
