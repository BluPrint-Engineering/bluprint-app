import { useEffect, useState } from "react";

const THEME_KEY = "bp-theme";
const SWITCHING_CLASS = "theme-switching";

function storedTheme(): boolean {
	try {
		return localStorage.getItem(THEME_KEY) === "dark";
	} catch {
		return false;
	}
}

/** `index.html` reads the same stored choice to apply it before first paint. */
export function useTheme() {
	const [dark, setDark] = useState(storedTheme);

	useEffect(() => {
		const root = document.documentElement;
		const changed = root.classList.contains("dark") !== dark;
		let frame = 0;
		if (changed) {
			root.classList.add(SWITCHING_CLASS);
			root.classList.toggle("dark", dark);
			// Two frames: the first computes and paints the new colors with transitions off.
			frame = requestAnimationFrame(() => {
				frame = requestAnimationFrame(() =>
					root.classList.remove(SWITCHING_CLASS),
				);
			});
		}
		try {
			localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
		} catch {
			// per-viewer convenience only; a blocked storage falls back to the default theme
		}
		return () => {
			cancelAnimationFrame(frame);
			root.classList.remove(SWITCHING_CLASS);
		};
	}, [dark]);

	return { dark, setDark, toggle: () => setDark((shown) => !shown) };
}
