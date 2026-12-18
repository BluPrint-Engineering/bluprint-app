import { readFileSync } from "node:fs";
import { join } from "node:path";

export const FIXTURES = {
	planPng: { name: "plan.png", width: 64, height: 40 },
	pinPhotoJpeg: { name: "pin-photo.jpg", width: 48, height: 36 },
	cameraJpegTurned: { name: "camera.jpg", width: 30, height: 40 },
	planPdf: { name: "plan.pdf" },
} as const;

export function fixtureBytes(name: string): Buffer {
	return readFileSync(join(__dirname, "files", name));
}

export const PROFILE_PHOTO_FIXTURES = {
	square512: { name: "photo-512.jpg", side: 512 },
	square256: { name: "photo-256.jpg", side: 256 },
	rectangle: { name: "photo-512x400.jpg" },
	tooBig: { name: "photo-600.jpg" },
	png: { name: "photo-512.png" },
} as const;

export function profilePhotoBytes(name: string): Buffer {
	return readFileSync(join(__dirname, "profile-photos", name));
}
