import { useCallback, useLayoutEffect, useRef, useState } from "react";

export function balancedColumns(count: number, perRow: number): number {
	if (count <= 0) return 1;
	const rows = Math.ceil(count / Math.max(1, perRow));
	return Math.ceil(count / rows);
}

export function cellsPerRow(
	available: number,
	cell: number,
	gap: number,
): number {
	return Math.max(1, Math.floor((available + gap) / (cell + gap)));
}

const px = (style: CSSStyleDeclaration, name: string) =>
	Number.parseFloat(style.getPropertyValue(name)) || 0;

interface Measure {
	width: number;
	label: number;
	char: number;
	pad: number;
	minCell: number;
	gap: number;
}

const MAX_CELL = 112;

const UNMEASURED: Measure = {
	width: 0,
	label: 0,
	char: 0,
	pad: 0,
	minCell: 0,
	gap: 0,
};

export function useFacadeColumns(widest: number, longestName: number) {
	const [m, setMeasure] = useState(UNMEASURED);
	const observer = useRef<ResizeObserver | null>(null);

	const ref = useCallback((element: HTMLElement | null) => {
		observer.current?.disconnect();
		observer.current = null;
		if (!element || typeof ResizeObserver === "undefined") return;
		const measure = () => {
			const style = getComputedStyle(element);
			setMeasure({
				width: element.clientWidth,
				label: px(style, "--label"),
				char: px(style, "--char"),
				pad: px(style, "--pad"),
				minCell: px(style, "--min-cell"),
				gap: px(style, "--gap"),
			});
		};
		measure();
		observer.current = new ResizeObserver(measure);
		observer.current.observe(element);
	}, []);

	useLayoutEffect(() => () => observer.current?.disconnect(), []);

	const cell = Math.min(
		MAX_CELL,
		Math.max(m.minCell, Math.ceil(longestName * m.char + m.pad)),
	);
	const perRow =
		m.width === 0
			? widest
			: cellsPerRow(m.width - m.label - m.gap, cell, m.gap);
	return { ref, columns: balancedColumns(widest, perRow) };
}
