import { type CSSProperties, useEffect, useState } from "react";

const TOP_GAP_PX = 48;

const isTextField = (element: Element | null) =>
	element instanceof HTMLTextAreaElement ||
	(element instanceof HTMLInputElement &&
		!["radio", "checkbox", "button", "submit"].includes(element.type));

// iOS Safari keeps the layout viewport as tall as the screen when the keyboard opens and
// pans the visual viewport instead, so a `fixed bottom-0` sheet ends up under the keyboard
// or off screen. Pinning it to the visual viewport is the only measure that holds through
// both the resize and the pan. It applies only while a text field of the form has focus, so
// pinch zoom or another sheet's keyboard never moves a sheet that has nothing to type in.
export function useVisualViewportBox(
	formId: string,
): CSSProperties | undefined {
	const [box, setBox] = useState<CSSProperties>();

	useEffect(() => {
		const viewport = window.visualViewport;
		if (!viewport) return;
		function measure() {
			if (!viewport) return;
			const typing =
				isTextField(document.activeElement) &&
				document.getElementById(formId)?.contains(document.activeElement);
			if (!typing || viewport.scale !== 1) return setBox(undefined);
			setBox({
				bottom: Math.max(
					Math.round(window.innerHeight - viewport.offsetTop - viewport.height),
					0,
				),
				maxHeight: Math.max(viewport.height - TOP_GAP_PX, 0),
			});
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
