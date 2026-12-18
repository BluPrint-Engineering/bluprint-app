import { type PointerEvent, type RefObject, useRef } from "react";
import { type Crop, type ImageSize, panCrop } from "./cropGeometry";

interface Drag {
	pointerId: number;
	x: number;
	y: number;
	from: Crop;
}

export function useCropDrag(
	hole: RefObject<HTMLDivElement | null>,
	image: ImageSize | null,
	crop: Crop | null,
	setCrop: (crop: Crop) => void,
	onStart: () => void,
) {
	const drag = useRef<Drag | null>(null);

	function end(event: PointerEvent) {
		if (drag.current?.pointerId === event.pointerId) drag.current = null;
	}

	return {
		onPointerDown(event: PointerEvent<HTMLDivElement>) {
			if (!crop) return;
			// Moves are measured from where the drag began, so two moves handled before a redraw lose nothing.
			drag.current = {
				pointerId: event.pointerId,
				x: event.clientX,
				y: event.clientY,
				from: crop,
			};
			onStart();
			event.currentTarget.setPointerCapture?.(event.pointerId);
		},
		onPointerMove(event: PointerEvent) {
			const start = drag.current;
			if (!start || start.pointerId !== event.pointerId || !image) return;
			const holePixels = hole.current?.getBoundingClientRect().width ?? 0;
			if (holePixels <= 0) return;
			setCrop(
				panCrop(
					image,
					start.from,
					event.clientX - start.x,
					event.clientY - start.y,
					holePixels,
				),
			);
		},
		onPointerUp: end,
		onPointerCancel: end,
	};
}
