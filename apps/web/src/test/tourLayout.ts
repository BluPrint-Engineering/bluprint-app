import { afterEach, beforeEach, vi } from "vitest";

export function stubVisibleLayout() {
	beforeEach(() => {
		vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
			x: 10,
			y: 10,
			top: 10,
			left: 10,
			right: 210,
			bottom: 110,
			width: 200,
			height: 100,
			toJSON: () => ({}),
		});
		vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockReturnValue(
			document.body,
		);
	});
	afterEach(() => vi.restoreAllMocks());
}
