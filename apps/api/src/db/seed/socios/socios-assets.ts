import type { FileContentType } from "@bluprint/shared";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readImageHeader } from "../../../files/inspection/image-header";
import type { PhotoKey } from "./socios-pin-catalog";
import type { PlanFile } from "./socios-plan-files";
import type { EmployeeKey } from "./socios-projects";

export const ASSETS_DIR = join(__dirname, "../../../../seed-assets/socios");

export interface Asset {
	bytes: Uint8Array;
	contentType: FileContentType;
	width: number;
	height: number;
}

const cache = new Map<string, Asset>();

export function loadAsset(relativePath: string): Asset {
	const cached = cache.get(relativePath);
	if (cached) return cached;
	const bytes = new Uint8Array(readFileSync(join(ASSETS_DIR, relativePath)));
	const header = readImageHeader(bytes);
	if (!header) {
		throw new Error(`Seed asset ${relativePath} is not a PNG or JPEG image.`);
	}
	const asset = { bytes, ...header };
	cache.set(relativePath, asset);
	return asset;
}

export const faceAsset = (employee: EmployeeKey) =>
	loadAsset(`faces/${employee}.jpg`);
export const planAsset = (file: PlanFile) =>
	loadAsset(`plans/${file.fileName}`);
export const photoAsset = (photo: PhotoKey) => loadAsset(`photos/${photo}.jpg`);
export const thumbnailAsset = (photo: PhotoKey) =>
	loadAsset(`photos/${photo}.thumb.jpg`);
