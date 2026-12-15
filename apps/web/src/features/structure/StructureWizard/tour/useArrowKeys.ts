import { useEffect } from "react";

export function useArrowKeys(active: boolean) {
	useEffect(() => {
		if (!active) return;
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
	}, [active]);
}
