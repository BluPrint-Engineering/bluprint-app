import { MAX_FILE_BYTES } from "@bluprint/shared";
import { describe, expect, test, vi } from "vitest";
import { imageToSave, PlanImageTooLarge } from "./fitPlanImage";
import { planSaveFailure } from "./saveFailure";

const signal = new AbortController().signal;
const small = new Blob(["jpeg"], { type: "image/jpeg" });

describe("image to save (#480)", () => {
	test("keeps a typed image that already fits", async () => {
		const redraw = vi.fn();
		await expect(imageToSave(small, redraw, signal)).resolves.toBe(small);
		expect(redraw).not.toHaveBeenCalled();
	});

	test("uses the redraw when the image has no type, and warns without retry when it still does not fit", async () => {
		const untyped = new Blob(["jpeg"], { type: "" });
		const fitted = new Blob(["png"], { type: "image/png" });
		await expect(
			imageToSave(untyped, async () => fitted, signal),
		).resolves.toBe(fitted);

		const over = new Blob([new Uint8Array(MAX_FILE_BYTES + 1)], {
			type: "image/png",
		});
		await expect(
			imageToSave(untyped, async () => over, signal),
		).rejects.toBeInstanceOf(PlanImageTooLarge);
		expect(planSaveFailure(new PlanImageTooLarge())).toEqual({
			message: "Imagem muito grande.\nRecorte a planta.",
			retry: false,
		});
	});
});
