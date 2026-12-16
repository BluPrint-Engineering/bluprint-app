import { type PointerEvent, type RefObject, useEffect, useRef } from "react";
import type { PageArea } from "../../pdf/pageArea";
import { type Corner, dragCorner } from "./cropCorners";

export function useCropDrag(
	frame: RefObject<HTMLElement | null>,
	area: PageArea,
	onChange: (area: PageArea) => void,
) {
	const stop = useRef<(() => void) | null>(null);
	useEffect(() => () => stop.current?.(), []);

	return (corner: Corner) => (event: PointerEvent<HTMLElement>) => {
		const rect = frame.current?.getBoundingClientRect();
		if (!rect || event.button !== 0 || !event.isPrimary) return;
		event.preventDefault();
		stop.current?.();
		const start = area;
		const { pointerId, clientX, clientY } = event;
		const follow = (moved: globalThis.PointerEvent) => {
			if (moved.pointerId !== pointerId) return;
			const dx = (moved.clientX - clientX) / rect.width;
			const dy = (moved.clientY - clientY) / rect.height;
			onChange(dragCorner(start, corner, dx, dy));
		};
		const release = (ended: globalThis.PointerEvent) => {
			if (ended.pointerId === pointerId) end();
		};
		const secondFinger = (down: globalThis.PointerEvent) => {
			if (down.pointerId === pointerId) return;
			onChange(start);
			end();
		};
		const end = () => {
			window.removeEventListener("pointermove", follow);
			window.removeEventListener("pointerup", release);
			window.removeEventListener("pointercancel", release);
			window.removeEventListener("pointerdown", secondFinger, true);
			stop.current = null;
		};
		window.addEventListener("pointermove", follow);
		window.addEventListener("pointerup", release);
		window.addEventListener("pointercancel", release);
		window.addEventListener("pointerdown", secondFinger, true);
		stop.current = end;
	};
}
