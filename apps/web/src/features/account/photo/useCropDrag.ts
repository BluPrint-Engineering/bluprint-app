import { type PointerEvent, type RefObject, useRef } from "react";
import { type Crop, type ImageSize, panCrop } from "./cropGeometry";

interface Drag {
	pointerId: number;
	x: number;
	y: number;
}

export function useCropDrag(
	hole: RefObject<HTMLDivElement | null>,
	image: ImageSize | null,
	crop: Crop | null,
	setCrop: (crop: Crop) => void,
) {
	const drag = useRef<Drag | null>(null);

	function end(event: PointerEvent) {
		if (drag.current?.pointerId === event.pointerId) drag.current = null;
	}

	return {
		onPointerDown(event: PointerEvent<HTMLDivElement>) {
			drag.current = {
				pointerId: event.pointerId,
				x: event.clientX,
				y: event.clientY,
			};
			event.currentTarget.setPointerCapture?.(event.pointerId);
		},
		onPointerMove(event: PointerEvent) {
			const start = drag.current;
			if (!start || start.pointerId !== event.pointerId || !image || !crop) {
				return;
			}
			const holePixels = hole.current?.getBoundingClientRect().width ?? 0;
			if (holePixels <= 0) return;
			drag.current = {
				pointerId: start.pointerId,
				x: event.clientX,
				y: event.clientY,
			};
			setCrop(
				panCrop(
					image,
					crop,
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
