import "@testing-library/jest-dom/vitest";
import { act, configure } from "@testing-library/react";
import { installIntersectionObserver, installViewport } from "./viewport";

configure({ asyncUtilTimeout: 3000 });

const nativeSetTimeout = window.setTimeout.bind(window);
window.setTimeout = ((
	handler: TimerHandler,
	timeout?: number,
	...args: unknown[]
) => {
	if (typeof handler !== "function") {
		return nativeSetTimeout(handler, timeout, ...args);
	}
	return nativeSetTimeout(() => {
		act(() => {
			handler(...args);
		});
	}, timeout);
}) as typeof window.setTimeout;

const nativeClick = HTMLElement.prototype.click;
HTMLElement.prototype.click = function click() {
	act(() => {
		nativeClick.call(this);
	});
};

globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
};

Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

// jsdom lacks it; real browsers decode the file
HTMLImageElement.prototype.decode ??= () => Promise.resolve();

window.scrollTo = () => {};
Element.prototype.scrollIntoView ??= () => {};

installViewport();
installIntersectionObserver();

function removeLibraryStyles() {
	for (const style of document.head.querySelectorAll("style")) {
		style.remove();
	}
}

beforeEach(removeLibraryStyles);
