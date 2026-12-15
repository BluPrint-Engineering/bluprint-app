import { useEffect } from "react";
import { tallTargetAnchor } from "./tourAnchor";
import { type TourStop, tourSelector } from "./tourStops";

// Joyride sometimes skips its scroll to the next stop, leaving a stop and its balloon below the window; after its own 300 ms scroll has had time to finish, the element its balloon anchors to, still entirely out of view, is brought to the middle.
const SETTLE_MS = 700;

export function useScrollRescue(
	stops: readonly TourStop[],
	index: number,
	active: boolean,
) {
	useEffect(() => {
		const stop = stops[index];
		if (!active || !stop) return;
		const timer = setTimeout(() => {
			const target =
				tallTargetAnchor(stop) ?? document.querySelector(tourSelector(stop));
			if (!target) return;
			const { top, bottom } = target.getBoundingClientRect();
			if (bottom < 0 || top > window.innerHeight) {
				target.scrollIntoView({ block: "center" });
			}
		}, SETTLE_MS);
		return () => clearTimeout(timer);
	}, [stops, index, active]);
}
