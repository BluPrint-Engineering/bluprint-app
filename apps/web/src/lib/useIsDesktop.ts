import { useSyncExternalStore } from "react";

function minWidthStore(query: string) {
	return {
		subscribe(onChange: () => void) {
			const media = window.matchMedia(query);
			media.addEventListener("change", onChange);
			return () => media.removeEventListener("change", onChange);
		},
		matches: () => window.matchMedia(query).matches,
	};
}

/** Must match Tailwind's `md` breakpoint. */
const desktop = minWidthStore("(min-width: 48rem)");
/** Must match Tailwind's `lg` breakpoint. */
const wide = minWidthStore("(min-width: 64rem)");

export function useIsDesktop(): boolean {
	return useSyncExternalStore(desktop.subscribe, desktop.matches);
}

export function useIsWide(): boolean {
	return useSyncExternalStore(wide.subscribe, wide.matches);
}
