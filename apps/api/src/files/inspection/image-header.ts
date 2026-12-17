import type { FileContentType } from "@bluprint/shared";

export interface ImageHeader {
	contentType: FileContentType;
	width: number;
	height: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_START = [0xff, 0xd8, 0xff];
const MAX_PNG_SIDE = 0x7fffffff;

const JPEG_START_OF_FRAME = new Set([
	0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const JPEG_STANDALONE = new Set([
	0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7,
]);
const JPEG_START_OF_SCAN = 0xda;
const JPEG_END_OF_IMAGE = 0xd9;
const JPEG_EXIF_SEGMENT = 0xe1;
const EXIF_ORIENTATION_TAG = 0x0112;
const ORIENTATIONS_THAT_TURN = new Set([5, 6, 7, 8]);

function viewOf(bytes: Uint8Array): DataView {
	return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function startsWith(bytes: Uint8Array, prefix: number[]): boolean {
	return prefix.every((byte, index) => bytes[index] === byte);
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
	return String.fromCharCode(...bytes.subarray(start, start + length));
}

function readPng(bytes: Uint8Array): ImageHeader | null {
	if (bytes.length < 24 || ascii(bytes, 12, 4) !== "IHDR") return null;
	const view = viewOf(bytes);
	const width = view.getUint32(16);
	const height = view.getUint32(20);
	if (width < 1 || height < 1 || width > MAX_PNG_SIDE || height > MAX_PNG_SIDE)
		return null;

	return { contentType: "image/png", width, height };
}

export function readExifOrientation(segment: Uint8Array): number | null {
	if (segment.length < 14 || ascii(segment, 0, 6) !== "Exif\0\0") return null;
	const tiff = segment.subarray(6);
	const view = viewOf(tiff);
	const order = ascii(tiff, 0, 2);
	const little = order === "II";
	if ((!little && order !== "MM") || view.getUint16(2, little) !== 42)
		return null;

	const directory = view.getUint32(4, little);
	if (directory + 2 > tiff.length) return null;
	const entries = view.getUint16(directory, little);
	for (let index = 0; index < entries; index++) {
		const entry = directory + 2 + index * 12;
		if (entry + 12 > tiff.length) return null;
		if (view.getUint16(entry, little) === EXIF_ORIENTATION_TAG) {
			return view.getUint16(entry + 8, little);
		}
	}

	return null;
}

function readJpeg(bytes: Uint8Array): ImageHeader | null {
	const view = viewOf(bytes);
	let orientation: number | null = null;
	let offset = 2;
	while (offset + 4 <= bytes.length) {
		if (bytes[offset] !== 0xff) return null;
		const marker = bytes[offset + 1]!;
		if (marker === 0xff) {
			offset += 1;
			continue;
		}
		if (JPEG_STANDALONE.has(marker)) {
			offset += 2;
			continue;
		}
		if (marker === JPEG_START_OF_SCAN || marker === JPEG_END_OF_IMAGE)
			return null;

		const length = view.getUint16(offset + 2);
		if (length < 2) return null;
		if (JPEG_START_OF_FRAME.has(marker)) {
			if (offset + 9 > bytes.length) return null;
			const height = view.getUint16(offset + 5);
			const width = view.getUint16(offset + 7);
			if (width < 1 || height < 1) return null;
			const turned = ORIENTATIONS_THAT_TURN.has(orientation ?? 1);

			return {
				contentType: "image/jpeg",
				width: turned ? height : width,
				height: turned ? width : height,
			};
		}
		if (marker === JPEG_EXIF_SEGMENT && orientation === null) {
			orientation = readExifOrientation(
				bytes.subarray(offset + 4, offset + 2 + length),
			);
		}
		offset += 2 + length;
	}

	return null;
}

export function readImageHeader(bytes: Uint8Array): ImageHeader | null {
	if (startsWith(bytes, PNG_SIGNATURE)) return readPng(bytes);
	if (startsWith(bytes, JPEG_START)) return readJpeg(bytes);

	return null;
}
