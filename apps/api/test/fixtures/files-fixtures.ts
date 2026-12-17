import { readFileSync } from "node:fs";
import { join } from "node:path";

export const FIXTURES = {
	planPng: { name: "plan.png", width: 64, height: 40 },
	pinPhotoJpeg: { name: "pin-photo.jpg", width: 48, height: 36 },
	cameraJpegTurned: { name: "camera.jpg", width: 30, height: 40 },
	turnableJpeg: { name: "turnable.jpg", width: 64, height: 48 },
	planPdf: { name: "plan.pdf" },
} as const;

export function fixtureBytes(name: string): Buffer {
	return readFileSync(join(__dirname, "files", name));
}
