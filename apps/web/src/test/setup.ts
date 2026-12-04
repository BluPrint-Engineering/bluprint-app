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

window.scrollTo = () => {};
Element.prototype.scrollIntoView ??= () => {};

installViewport();
installIntersectionObserver();

// sonner and vaul inject their CSS into document.head on import, after setup files run, so this has to run per test. Each style lookup behind a role query otherwise matches all their rules in jsdom; none sets display or visibility.
beforeEach(() => {
	for (const style of document.head.querySelectorAll("style")) {
		style.remove();
	}
});
