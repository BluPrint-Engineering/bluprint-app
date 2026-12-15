import { useEffect, useState } from "react";

const LAYER =
	'[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

export function hasBlockingLayer(): boolean {
	return [...document.querySelectorAll(LAYER)].some(
		(layer) => !layer.closest("[data-tour-layer]"),
	);
}

export function useBlockingLayer(): boolean {
	const [blocked, setBlocked] = useState(hasBlockingLayer);
	useEffect(() => {
		const update = () => setBlocked(hasBlockingLayer());
		const observer = new MutationObserver(update);
		observer.observe(document.body, { childList: true, subtree: true });
		update();
		return () => observer.disconnect();
	}, []);
	return blocked;
}
