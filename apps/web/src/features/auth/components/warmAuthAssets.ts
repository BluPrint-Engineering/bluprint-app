const held = new Set<HTMLImageElement>();
const requested = new Set<string>();

/** The one file the login screen paints per theme: the art on desktop, the badge mark on a phone. */
export function themeAssets(dark: boolean, desktop: boolean): string[] {
	if (desktop) return [`/brand/login-art-${dark ? "dark" : "light"}.avif`];
	return [`/brand/${dark ? "logo-mark-white.svg" : "logo-mark.svg"}`];
}

/**
 * Fetches and decodes a file before its element needs it. The decoded copy is
 * kept by holding the `Image`: without it the first paint after a theme switch
 * shows the empty panel until the file arrives.
 */
export function warm(url: string) {
	if (requested.has(url)) return;
	requested.add(url);
	const image = new Image();
	held.add(image);
	image.src = url;
	// An unsupported format rejects; the stylesheet's own fallback file still loads.
	image.decode().catch(() => {});
}

/** The screen shows `dark`'s theme: warm what the other theme will show on a switch. */
export function warmOtherTheme(dark: boolean) {
	const desktop = window.matchMedia("(min-width: 900px)").matches;
	for (const url of themeAssets(!dark, desktop)) warm(url);
}
