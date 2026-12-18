import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { START_CROP } from "@/features/files/crop/cropCorners";
import type { PageArea } from "../../pdf/pageArea";
import { CROP_SETTLE_MS, type DrawCrop, useCropFinal } from "./useCropFinal";

const page = { blob: new Blob(["png"]), width: 3277, height: 2317 };

beforeEach(() => {
	vi.useFakeTimers();
	let made = 0;
	URL.createObjectURL = vi.fn(() => `blob:crop-${++made}`);
	URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.useRealTimers());

async function settle() {
	await act(async () => {
		await vi.advanceTimersByTimeAsync(CROP_SETTLE_MS);
	});
}

describe("useCropFinal", () => {
	it("never shows a revoked image when the same box comes back (#481)", async () => {
		const draw: DrawCrop = vi.fn(async () => page);
		const { result, rerender } = renderHook(
			({ area }: { area: PageArea | null }) => useCropFinal(draw, area),
			{ initialProps: { area: START_CROP as PageArea | null } },
		);
		await settle();
		rerender({ area: null });
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:crop-1");
		rerender({ area: START_CROP });
		expect(result.current).toEqual({ kind: "drawing", area: START_CROP });
		await settle();
		expect(result.current).toMatchObject({ kind: "ready", url: "blob:crop-2" });
	});
});
