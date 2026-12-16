import { TUTORIAL_CHAPTERS, type TutorialChapter } from "@bluprint/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTutorialSeen } from "../../api/tutorial";
import { dueChapter } from "./dueChapter";
import { fullSequence } from "./fullSequence";
import {
	chapterOfSection,
	stopsFor,
	type TourEvent,
	type TourLayout,
	type TourSection,
	type TourStop,
} from "./tourStops";
import { useArrowKeys } from "./useArrowKeys";
import { useBlockingLayer } from "./useBlockingLayer";
import { useReachedSection } from "./useReachedSection";
import { targetsPresent, useTargetsPresent } from "./useTargetsPresent";

// react-joyride focuses its primary button 100 ms after a step opens and restores the previous focus when it unmounts, later than our effect.
const FOCUS_DELAY_MS = 250;

function nothingFocused() {
	const active = document.activeElement;
	return active === null || active === document.body;
}

interface Run {
	chapter: TutorialChapter | null;
	completes: readonly TutorialChapter[];
	layout: TourLayout;
	stops: readonly TourStop[];
	index: number;
}

export function useWizardTour({
	desktop,
	extending,
	towers,
	mobileStep,
	checking,
}: {
	desktop: boolean;
	extending: boolean;
	towers: number;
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
			const stops = stopsFor(opening, layout, { extending, towers });
			if (!targetsPresent(stops)) return;
			if (document.activeElement instanceof HTMLElement)
				document.activeElement.blur();
			setRun({
				chapter: opening,
				completes: [opening],
				layout,
				stops,
				index: 0,
			});
		},
		[layout, extending, towers],
	);

	const openAll = useCallback(() => {
		const { stops, completes } = fullSequence(layout, { extending, towers });
		if (stops.length === 0) return;
		if (document.activeElement instanceof HTMLElement)
			document.activeElement.blur();
		setRun({ chapter: null, completes, layout, stops, index: 0 });
	}, [layout, extending, towers]);

	const due = dueChapter({
		ready: seen.ready,
		seen: seen.chapters,
		chapter,
		layout,
		where: { extending, towers },
	});
	const stops = stopsFor(chapter, layout, { extending, towers });
	const present = useTargetsPresent(stops);
	useEffect(() => {
		if (due && present && !run && !blocked) open(due);
	}, [due, present, run, blocked, open]);

	useEffect(() => {
		if (run || !returnFocus.current) return;
		returnFocus.current = false;
		const timer = setTimeout(() => {
			if (nothingFocused()) button.current?.focus({ preventScroll: true });
		}, FOCUS_DELAY_MS);
		return () => clearTimeout(timer);
	}, [run]);

	const end = useCallback(
		(marked: readonly TutorialChapter[]) => {
			if (marked.length > 0) mark(marked);
			returnFocus.current = true;
			setRun(null);
		},
		[mark],
	);

	const onEvent = useCallback(
		({ kind, index }: TourEvent) => {
			if (!run) return;
			const last = index >= run.stops.length - 1;
			if (kind === "missing") {
				end([]);
			} else if (kind === "next") {
				if (last) end(run.completes);
				else setRun({ ...run, index: index + 1 });
			} else if (kind === "prev") {
				setRun({ ...run, index: Math.max(index - 1, 0) });
			} else {
				end(TUTORIAL_CHAPTERS);
			}
		},
		[run, end],
	);

	const stale =
		run !== null &&
		(run.layout !== layout ||
			(run.chapter !== null && run.chapter !== chapter));
	useEffect(() => {
		if (stale) end([]);
	}, [stale, end]);

	useArrowKeys(run !== null && !blocked);

	return {
		run: run && { stops: run.stops, index: run.index, active: !blocked },
		onEvent,
		button: {
			ref: button,
			visible: present,
			open: desktop ? openAll : () => open(chapter),
		},
	};
}
