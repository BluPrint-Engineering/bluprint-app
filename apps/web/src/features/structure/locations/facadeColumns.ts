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
}

const UNMEASURED: Measure = { width: 0, label: 0, char: 0, pad: 0, minCell: 0 };

/**
 * Every floor of a tower shares one column count, so 1501 stays above 1401.
 * The sizes come from custom properties on the list (`--label`, `--char`,
 * `--pad`, `--min-cell`, in px) because they change with the breakpoint. An
 * unmeasured list (first paint, jsdom) keeps all units on one row.
 */
export function useFacadeColumns(
	widest: number,
	longestName: number,
	gap: number,
) {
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
			});
		};
		measure();
		observer.current = new ResizeObserver(measure);
		observer.current.observe(element);
	}, []);

	useLayoutEffect(() => () => observer.current?.disconnect(), []);

	const cell = Math.max(m.minCell, Math.ceil(longestName * m.char + m.pad));
	const perRow =
		m.width === 0 ? widest : cellsPerRow(m.width - m.label - gap, cell, gap);
	return { ref, columns: balancedColumns(widest, perRow) };
}
