import { type CSSProperties, useEffect, useState } from "react";

const TOP_GAP_PX = 48;

// iOS Safari keeps the layout viewport as tall as the screen when the keyboard opens and
// pans the visual viewport instead, so a `fixed bottom-0` sheet ends up under the keyboard
// or off screen. Pinning it to the visual viewport's bottom edge is the only measure that
// holds through both the resize and the pan.
export function useVisualViewportBox(): CSSProperties | undefined {
	const [box, setBox] = useState<CSSProperties>();

	useEffect(() => {
		const viewport = window.visualViewport;
		if (!viewport) return;
		function measure() {
			if (!viewport) return;
			const covered = Math.round(
				window.innerHeight - viewport.offsetTop - viewport.height,
			);
			setBox(
				covered > 0
					? {
							bottom: covered,
							maxHeight: Math.max(viewport.height - TOP_GAP_PX, 0),
						}
					: undefined,
			);
		}
		viewport.addEventListener("resize", measure);
		viewport.addEventListener("scroll", measure);
		measure();
		return () => {
			viewport.removeEventListener("resize", measure);
			viewport.removeEventListener("scroll", measure);
		};
	}, []);

	return box;
}
