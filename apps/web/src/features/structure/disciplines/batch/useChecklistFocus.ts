import { type RefObject, useLayoutEffect, useRef } from "react";
import type { TargetReading } from "./useTargetDisciplines";

type Target = () => HTMLElement | null | undefined;

export const boxesIn = (section: HTMLElement | null) => [
	...(section?.querySelectorAll<HTMLElement>('[role="checkbox"]') ?? []),
];

const holderIn = (section: HTMLElement | null) =>
	section?.querySelector<HTMLElement>('[role="status"], button');

export function useChecklistFocus(
	section: RefObject<HTMLElement | null>,
	newButton: RefObject<HTMLElement | null>,
	status: TargetReading,
) {
	const waiting = useRef<Target>(undefined);

	// Radix FocusScope moves focus to the dialog once the focused element leaves the DOM; a layout effect runs before its MutationObserver
	useLayoutEffect(() => {
		const target = waiting.current;
		if (!target) return;
		if (status !== "reading") waiting.current = undefined;
		const active = document.activeElement;
		if (active === null || active === document.body) {
			(target() ?? holderIn(section.current))?.focus();
		}
	}, [status, section]);

	return {
		backFromCreation: () => {
			const target: Target = () =>
				newButton.current ?? boxesIn(section.current).at(-1);
			const now = target();
			if (now) return now;
			waiting.current = target;
			return holderIn(section.current);
		},
		beforeRetry: () => {
			waiting.current = () => boxesIn(section.current).at(0);
		},
	};
}
