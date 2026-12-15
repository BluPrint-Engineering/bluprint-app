import { useEffect, useState } from "react";
import type { TourSection } from "./tourStops";

const SETTLE_MS = 250;

export const SECTION_ATTRIBUTE = "data-tour-section";

export function reachedSection(
	sections: readonly { id: TourSection; top: number }[],
	viewportHeight: number,
): TourSection {
	const reached = sections.filter(({ top }) => top <= viewportHeight / 2);
	return reached.at(-1)?.id ?? sections[0]?.id ?? "towers";
}

function measure(): TourSection {
	const sections = [
		...document.querySelectorAll<HTMLElement>(`[${SECTION_ATTRIBUTE}]`),
	].map((element) => ({
		id: element.getAttribute(SECTION_ATTRIBUTE) as TourSection,
		top: element.getBoundingClientRect().top,
	}));
	return reachedSection(sections, window.innerHeight);
}

export function useReachedSection(enabled: boolean): TourSection {
	const [section, setSection] = useState<TourSection>("towers");
	useEffect(() => {
		if (!enabled) return;
		let timer: ReturnType<typeof setTimeout> | undefined;
		function onScroll() {
			clearTimeout(timer);
			timer = setTimeout(() => setSection(measure()), SETTLE_MS);
		}
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			clearTimeout(timer);
			window.removeEventListener("scroll", onScroll);
		};
	}, [enabled]);
	return section;
}
