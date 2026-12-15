import { renderHook } from "@testing-library/react";
import type { Step } from "react-joyride";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useScrollRescue } from "./useScrollRescue";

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

	function mount(groupTop: number, groupHeight: number, titleTop: number) {
		document.body.innerHTML = `<div data-tour="area-groups"><span data-tour-anchor>Da obra</span></div>`;
		const groups = document.querySelector('[data-tour="area-groups"]');
		const title = document.querySelector("[data-tour-anchor]") as HTMLElement;
		vi.spyOn(groups as Element, "getBoundingClientRect").mockReturnValue(
			rect(groupTop, groupHeight),
		);
		vi.spyOn(title, "getBoundingClientRect").mockReturnValue(
			rect(titleTop, 24),
		);
		const steps: Step[] = [
			{
				target: title,
				content: "Cada área comum fica na obra ou num andar só.",
				spotlightTarget: '[data-tour="area-groups"]',
			},
		];
		renderHook(() => useScrollRescue(steps, 0, true));
		vi.advanceTimersByTime(800);
		return { title };
	}

	it("centers the title the balloon was handed when the tall group is only partly in the window", () => {
		const { title } = mount(-200, 1200, 900);
		expect(scrolled).toEqual([title]);
	});

	it("keeps watching the handed title when the group, measured now, would fit and be in view", () => {
		const { title } = mount(100, 200, 900);
		expect(scrolled).toEqual([title]);
	});

	it("leaves a stop alone when its anchor is already in the window", () => {
		mount(-200, 1200, 100);
		expect(scrolled).toEqual([]);
	});
});
