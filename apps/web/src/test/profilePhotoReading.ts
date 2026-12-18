import { vi } from "vitest";
import type { OpenedPhoto } from "@/features/account/photo/reduceProfilePhoto";

const JPEG_START = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46];
export const REDUCED_BYTES = Uint8Array.from(JPEG_START);
export const REDUCED_PHOTO = `data:image/jpeg;base64,${btoa(String.fromCharCode(...JPEG_START))}`;

// vi.mock factories load this module while the app is still importing the module they replace, so it imports no app code at run time.
export const photoReading = {
	openProfilePhoto: vi.fn(
		async (): Promise<OpenedPhoto> => ({
			source: document.createElement("canvas"),
			preview: "blob:chosen-photo",
		}),
	),
	reduceProfilePhoto: vi.fn(() => REDUCED_PHOTO),
};
