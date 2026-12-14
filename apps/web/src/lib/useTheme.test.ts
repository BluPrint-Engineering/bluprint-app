import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useTheme } from "./useTheme";

// BLA-198 point 8: the sticky search band and the account menu repainted after the rest of the screen.
describe("useTheme", () => {
	beforeEach(() => {
		vi.useFakeTimers({
			toFake: ["requestAnimationFrame", "cancelAnimationFrame"],
		});
		localStorage.clear();
		document.documentElement.className = "";
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	test("pauses transitions in the frame the theme changes and restores them two frames later", () => {
		const { result } = renderHook(() => useTheme());
		expect(document.documentElement).not.toHaveClass("theme-switching");

		act(() => result.current.toggle());
		expect(document.documentElement).toHaveClass("dark", "theme-switching");

		act(() => {
			vi.advanceTimersToNextFrame();
		});
		expect(document.documentElement).toHaveClass("theme-switching");

		act(() => {
			vi.advanceTimersToNextFrame();
		});
		expect(document.documentElement).toHaveClass("dark");
		expect(document.documentElement).not.toHaveClass("theme-switching");
	});

	test("does not pause transitions on mount when the stored theme is already applied", () => {
		localStorage.setItem("bp-theme", "dark");
		document.documentElement.classList.add("dark");
		renderHook(() => useTheme());
		expect(document.documentElement).not.toHaveClass("theme-switching");
	});
});
