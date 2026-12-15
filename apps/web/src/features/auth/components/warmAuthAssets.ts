const held = new Map<string, HTMLImageElement>();

function artExtension(): "avif" | "webp" {
	const typed = 'image-set(url("a.avif") type("image/avif"))';
	return globalThis.CSS?.supports?.("background-image", typed)
		? "avif"
		: "webp";
}

export function themeAssets(dark: boolean, desktop: boolean): string[] {
	if (desktop)
		return [`/brand/login-art-${dark ? "dark" : "light"}.${artExtension()}`];
	return [`/brand/${dark ? "logo-mark-white.svg" : "logo-mark.svg"}`];
}

function sharedAssets(desktop: boolean): string[] {
	return [`/brand/${desktop ? "logo-lockup-white.svg" : "wordmark-white.svg"}`];
}

// The decoded copy is dropped unless the Image stays referenced.
function warm(url: string) {
	if (held.has(url)) return;
	const image = new Image();
	held.set(url, image);
	image.src = url;
	image.decode().catch(() => {});
}

const isDesktop = () => window.matchMedia("(min-width: 900px)").matches;

export function warmCurrentTheme() {
	const desktop = isDesktop();
	const dark = document.documentElement.classList.contains("dark");
	for (const url of [...themeAssets(dark, desktop), ...sharedAssets(desktop)])
		warm(url);
}

export function warmOtherTheme(dark: boolean) {
	for (const url of themeAssets(!dark, isDesktop())) warm(url);
}
