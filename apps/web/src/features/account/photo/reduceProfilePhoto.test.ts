import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageUnreadableError } from "@/features/files/reduceImage";
import {
	openProfilePhoto,
	photoFile,
	reduceProfilePhoto,
} from "./reduceProfilePhoto";

interface Encoded {
	width: number;
	height: number;
	type: string | undefined;
	quality: unknown;
}

let drawn: unknown[][];
let encoded: Encoded[];

beforeEach(() => {
	drawn = [];
	encoded = [];
	vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
		() =>
			({
				imageSmoothingQuality: "low",
				drawImage: (...args: unknown[]) => drawn.push(args),
			}) as unknown as CanvasRenderingContext2D,
	);
	vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockImplementation(
		function toDataURL(this: HTMLCanvasElement, type, quality) {
			encoded.push({ width: this.width, height: this.height, type, quality });
			return "data:image/jpeg;base64,/9j/2w==";
		},
	);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe("reduceProfilePhoto (#590)", () => {
	it("draws the chosen square on a 512 px square and encodes it as JPEG at quality 0.8", () => {
		const source = document.createElement("canvas");

		reduceProfilePhoto(source, { x: 140, y: 0, size: 600 });

		expect(encoded).toEqual([
			{ width: 512, height: 512, type: "image/jpeg", quality: 0.8 },
		]);
		expect(drawn).toEqual([[source, 140, 0, 600, 600, 0, 0, 512, 512]]);
	});
});

describe("openProfilePhoto (#590)", () => {
	it("reads a 12 MP phone photo upright and keeps it within 2048 px for Ajustar foto", async () => {
		const bitmap = { width: 3024, height: 4032, close: vi.fn() };
		const read = vi.fn(async () => bitmap);
		vi.stubGlobal("createImageBitmap", read);
		const file = new File(["jpeg"], "IMG_0412.jpg", { type: "image/jpeg" });

		const opened = await openProfilePhoto(file);

		expect(read).toHaveBeenCalledWith(file, { imageOrientation: "from-image" });
		expect([opened.source.width, opened.source.height]).toEqual([1536, 2048]);
		expect(drawn).toEqual([[bitmap, 0, 0, 1536, 2048]]);
		expect(bitmap.close).toHaveBeenCalledOnce();
	});

	it("turns a file the browser cannot decode into ImageUnreadableError", async () => {
		vi.stubGlobal(
			"createImageBitmap",
			vi.fn(async () => {
				throw new DOMException("The source image cannot be decoded.");
			}),
		);

		await expect(
			openProfilePhoto(new File(["%PDF-1.7"], "planta.pdf")),
		).rejects.toBeInstanceOf(ImageUnreadableError);
	});
});

describe("photoFile (#590)", () => {
	it("gives back the JPEG bytes of a photo kept as text", async () => {
		const file = photoFile("data:image/jpeg;base64,/9j/2w==");

		expect(file.type).toBe("image/jpeg");
		expect([...new Uint8Array(await file.arrayBuffer())]).toEqual([
			0xff, 0xd8, 0xff, 0xdb,
		]);
	});
});
