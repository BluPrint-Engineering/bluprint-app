import { useCallback, useEffect, useRef, useState } from "react";
import type { DraftSection } from "./wizardDraft";
import { stepOfSection, type WizardStep } from "./wizardSteps";

export const HIGHLIGHT_ATTRIBUTE = "data-highlight";
export const HIGHLIGHT_MS = 1500;
export const FOCUS_CARD =
	"outline-none focus-visible:shadow-(--shadow-focus) transition-[box-shadow,background-color] duration-(--duration-slow) ease-standard data-highlight:bg-accent data-highlight:ring-2 data-highlight:ring-primary";
export const FOCUS_BLOCK = `-m-(--space-2) rounded-lg p-(--space-2) ${FOCUS_CARD}`;

export type GoToField = (
	section: DraftSection,
	fieldId?: string,
	options?: { highlight?: boolean },
) => void;

interface Reveal {
	id: string;
	highlight: boolean;
}

function useHighlight() {
	const shown = useRef<{
		element: HTMLElement;
		timer: ReturnType<typeof setTimeout>;
	}>(undefined);

	const clear = useCallback(() => {
		if (!shown.current) return;
		clearTimeout(shown.current.timer);
		shown.current.element.removeAttribute(HIGHLIGHT_ATTRIBUTE);
		shown.current = undefined;
	}, []);

	useEffect(() => clear, [clear]);

	return useCallback(
		(element: HTMLElement) => {
			clear();
			element.setAttribute(HIGHLIGHT_ATTRIBUTE, "");
			shown.current = { element, timer: setTimeout(clear, HIGHLIGHT_MS) };
		},
		[clear],
	);
}

export function useGoToField(
	steps: readonly WizardStep[],
	goToStep: (step: number) => void,
): GoToField {
	const [reveal, setReveal] = useState<Reveal>();
	const highlight = useHighlight();

	useEffect(() => {
		if (reveal === undefined) return;
		const show = () => {
			const field = document.getElementById(reveal.id);
			field?.scrollIntoView?.({ block: "center" });
			field?.focus({ preventScroll: true });
			if (field && reveal.highlight) highlight(field);
			setReveal(undefined);
		};
		if (!reveal.highlight) {
			show();
			return;
		}
		// A highlighted reveal comes from the check, which closes by going back
		// in history: a frame later, the browser has restored that entry's
		// scroll and a new step has scrolled to its top in this same commit;
		// either would otherwise move the field out of view.
		const frame = requestAnimationFrame(show);
		return () => cancelAnimationFrame(frame);
	}, [reveal, highlight]);

	return useCallback(
		(section, fieldId, options) => {
			goToStep(stepOfSection(steps, section));
			if (fieldId !== undefined) {
				setReveal({ id: fieldId, highlight: options?.highlight ?? false });
			}
		},
		[steps, goToStep],
	);
}
