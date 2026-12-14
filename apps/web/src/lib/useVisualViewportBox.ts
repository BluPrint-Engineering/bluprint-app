import { type CSSProperties, useEffect, useRef, useState } from "react";

const TOP_GAP_PX = 48;
// The visible height also shrinks by tens of pixels with the browser toolbar.
const KEYBOARD_MIN_PX = 100;

const isTextField = (element: Element | null) =>
	element instanceof HTMLTextAreaElement ||
	(element instanceof HTMLInputElement &&
		!["radio", "checkbox", "button", "submit"].includes(element.type));

// iOS Safari keeps the layout viewport at full height when the keyboard opens and pans the
// visual viewport, so a `fixed bottom-0` sheet ends up under the keyboard or off screen.
// Compensation starts when a text field of the form takes focus and lasts until the visible
// height is back, so moving focus to a button does not drop the sheet behind the keyboard.
export function useVisualViewportBox(
	formId: string,
): CSSProperties | undefined {
	const [box, setBox] = useState<CSSProperties>();
	const active = useRef(false);

	useEffect(() => {
		const viewport = window.visualViewport;
		if (!viewport) return;
		function measure() {
			if (!viewport) return;
			const covered = window.innerHeight - viewport.offsetTop - viewport.height;
			const reduced = window.innerHeight - viewport.height > KEYBOARD_MIN_PX;
			const typing =
				isTextField(document.activeElement) &&
				document.getElementById(formId)?.contains(document.activeElement);
			active.current =
				viewport.scale === 1 && reduced && (!!typing || active.current);
			setBox(
				active.current
					? {
							bottom: Math.max(Math.round(covered), 0),
							maxHeight: Math.max(viewport.height - TOP_GAP_PX, 0),
						}
					: undefined,
			);
		}
		viewport.addEventListener("resize", measure);
		viewport.addEventListener("scroll", measure);
		document.addEventListener("focusin", measure);
		document.addEventListener("focusout", measure);
		measure();
		return () => {
			viewport.removeEventListener("resize", measure);
			viewport.removeEventListener("scroll", measure);
			document.removeEventListener("focusin", measure);
			document.removeEventListener("focusout", measure);
		};
	}, [formId]);

	return box;
}
