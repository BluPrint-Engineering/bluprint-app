import { useSyncExternalStore } from "react";
import type { PinPhoto } from "../PhotoField/PhotoField";

const NONE: readonly PinPhoto[] = [];
const byPin = new Map<string, readonly PinPhoto[]>();
const listeners = new Set<() => void>();

function publish(): void {
	for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function keepUnsavedPhoto(pinId: string, photo: PinPhoto): void {
	const kept = byPin.get(pinId) ?? NONE;
	if (kept.some(({ id }) => id === photo.id)) return;
	byPin.set(pinId, [...kept, photo]);
	publish();
}

export function dropUnsavedPhoto(pinId: string, photoId: string): void {
	const kept = byPin.get(pinId) ?? NONE;
	if (!kept.some(({ id }) => id === photoId)) return;
	const rest = kept.filter(({ id }) => id !== photoId);
	if (rest.length) byPin.set(pinId, rest);
	else byPin.delete(pinId);
	publish();
}

export function forgetUnsavedPhotos(): void {
	byPin.clear();
	publish();
}

export function useUnsavedPhotos(pinId: string): readonly PinPhoto[] {
	return useSyncExternalStore(
		subscribe,
		() => byPin.get(pinId) ?? NONE,
		() => NONE,
	);
}
