import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TourStop } from "./tourStops";
import { useScrollRescue } from "./useScrollRescue";

const STOP: TourStop = {
	target: "area-groups",
	text: "Cada área comum fica na obra ou num andar só.",
	placement: "bottom",
};

function rect(top: number, height: number) {
	return { top, bottom: top + height, height } as DOMRect;
}

describe("the scroll rescue when Joyride does not scroll to a stop", () => {
	let scrolled: Element[];

	beforeEach(() => {
		vi.useFakeTimers();
		scrolled = [];
		Element.prototype.scrollIntoView = function (this: Element) {
			scrolled.push(this);
		};
		Object.defineProperty(window, "innerHeight", {
			value: 664,
			configurable: true,
		});
	});
	afterEach(() => {
		vi.useRealTimers();
		document.body.innerHTML = "";
	});

	function mount(groupTop: number, titleTop: number) {
		document.body.innerHTML = `<div data-tour="area-groups"><span data-tour-anchor>Da obra</span></div>`;
		const groups = document.querySelector('[data-tour="area-groups"]');
		const title = document.querySelector("[data-tour-anchor]");
		vi.spyOn(groups as Element, "getBoundingClientRect").mockReturnValue(
			rect(groupTop, 1200),
		);
		vi.spyOn(title as Element, "getBoundingClientRect").mockReturnValue(
			rect(titleTop, 24),
		);
		renderHook(() => useScrollRescue([STOP], 0, true));
		vi.advanceTimersByTime(800);
		return { groups, title };
	}

	it("centers the title the balloon anchors to when the tall group is only partly in the window", () => {
		const { title } = mount(-200, 900);
		expect(scrolled).toEqual([title]);
	});

	it("leaves a stop alone when its anchor is already in the window", () => {
		mount(-200, 100);
		expect(scrolled).toEqual([]);
	});
});
