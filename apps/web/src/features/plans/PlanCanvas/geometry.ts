export interface PlanMarker {
	id: string;
	number: number;
	x: number;
	y: number;
	color: string;
	done?: boolean;
}

export interface ImageRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface Fraction {
	x: number;
	y: number;
}

export const MARKER_MIN_SIZE = 24;
export const MARKER_MAX_SIZE = 32;
export const MAX_SCALE = 4;
export const TAP_RADIUS = 44;

const SIZE_FULL_AT_SCALE = 3;

export function markerSize(scale: number): number {
	const grown =
		MARKER_MIN_SIZE +
		((scale - 1) / (SIZE_FULL_AT_SCALE - 1)) *
			(MARKER_MAX_SIZE - MARKER_MIN_SIZE);
	return Math.min(MARKER_MAX_SIZE, Math.max(MARKER_MIN_SIZE, grown));
}

/** `rect` is the image's on-screen box, so zoom and pan are already in it. */
export function tapToFraction(
	tap: { clientX: number; clientY: number },
	rect: ImageRect,
): Fraction | null {
	if (rect.width <= 0 || rect.height <= 0) return null;
	const x = (tap.clientX - rect.left) / rect.width;
	const y = (tap.clientY - rect.top) / rect.height;
	if (x < 0 || x > 1 || y < 0 || y > 1) return null;
	return { x, y };
}

/** A pin's tip sits on its point; its head is half a marker above it. */
export function nearestMarker(
	markers: readonly PlanMarker[],
	tap: { clientX: number; clientY: number },
	rect: ImageRect,
	size: number,
	radius = TAP_RADIUS,
): PlanMarker | null {
	let best: PlanMarker | null = null;
	let bestDistance = radius;
	for (const marker of markers) {
		const headX = rect.left + marker.x * rect.width;
		const headY = rect.top + marker.y * rect.height - size / 2;
		const distance = Math.hypot(tap.clientX - headX, tap.clientY - headY);
		if (distance <= bestDistance) {
			best = marker;
			bestDistance = distance;
		}
	}
	return best;
}
