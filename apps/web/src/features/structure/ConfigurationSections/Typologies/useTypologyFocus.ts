import { useEffect, useRef } from "react";

export function registerIn<K>(map: Map<K, HTMLButtonElement>, key: K) {
	return (button: HTMLButtonElement | null) => {
		if (button) map.set(key, button);
		else map.delete(key);
	};
}

export function useTypologyFocus(editingId: string | undefined) {
	const createButtons = useRef(new Map<string, HTMLButtonElement>());
	const triggers = useRef(new Map<string, HTMLButtonElement>());
	const rows = useRef(new Map<string, HTMLButtonElement>());
	const newRoomField = useRef<HTMLInputElement>(null);
	const closedEditor = useRef<string>(undefined);
	useEffect(() => {
		if (editingId !== undefined || closedEditor.current === undefined) return;
		triggers.current.get(closedEditor.current)?.focus();
		closedEditor.current = undefined;
	}, [editingId]);
	return { createButtons, triggers, rows, newRoomField, closedEditor };
}
