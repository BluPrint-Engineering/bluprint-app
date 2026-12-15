import { useEffect, useRef } from "react";
import type { Step } from "react-joyride";

// Joyride sometimes skips its scroll to the next stop, leaving a stop and its balloon below the window; after its own 300 ms scroll has had time to finish, the element the balloon was handed, still entirely out of view, is brought to the middle. It reads the step Joyride received, never a fresh measure, so a window that resized meanwhile cannot make it watch another element.
const SETTLE_MS = 700;

export function useScrollRescue(
	steps: readonly Step[],
	index: number,
	active: boolean,
) {
	const latest = useRef(steps);
	latest.current = steps;
	const count = steps.length;

	useEffect(() => {
		if (!active || index >= count) return;
		const timer = setTimeout(() => {
			const wanted = latest.current[index]?.target;
			const target =
				typeof wanted === "string" ? document.querySelector(wanted) : wanted;
			if (!(target instanceof Element)) return;
			const { top, bottom } = target.getBoundingClientRect();
			if (bottom < 0 || top > window.innerHeight) {
				target.scrollIntoView({ block: "center" });
			}
		}, SETTLE_MS);
		return () => clearTimeout(timer);
	}, [count, index, active]);
}
