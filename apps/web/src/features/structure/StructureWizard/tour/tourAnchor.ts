import { type TourStop, tourSelector } from "./tourStops";

const BALLOON_ROOM = 280;

function fits(element: Element | null | undefined) {
	const height = element?.getBoundingClientRect().height ?? 0;
	return height <= window.innerHeight - BALLOON_ROOM;
}

// A target taller than the window leaves no room for the balloon beside it, so the balloon anchors to the short title marked data-tour-anchor, whose height does not grow with the draft; null means the target itself is the anchor.
export function tallTargetAnchor(stop: TourStop): HTMLElement | null {
	const target = document.querySelector(tourSelector(stop));
	const anchor = target?.querySelector("[data-tour-anchor]");
	if (fits(target) || !(anchor instanceof HTMLElement)) return null;
	return anchor;
}
