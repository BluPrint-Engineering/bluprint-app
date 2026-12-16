import { type RefObject, useLayoutEffect } from "react";

export function usePreviewTop(box: RefObject<HTMLElement | null>) {
	useLayoutEffect(() => {
		const element = box.current;
		if (!element) return;
		const publish = () => {
			const top = `${element.getBoundingClientRect().top + window.scrollY}px`;
			if (element.style.getPropertyValue("--preview-top") !== top)
				element.style.setProperty("--preview-top", top);
		};
		let frame = 0;
		// The new top resizes the preview and so the body this observes; setting it inside the observer's callback makes the browser report a ResizeObserver loop error, so it waits for the next frame.
		const schedule = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(publish);
		};
		publish();
		const observer = new ResizeObserver(schedule);
		observer.observe(document.body);
		window.addEventListener("resize", schedule);
		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
			window.removeEventListener("resize", schedule);
		};
	}, [box]);
}
