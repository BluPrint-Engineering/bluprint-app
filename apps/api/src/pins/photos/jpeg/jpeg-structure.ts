import { readExifOrientation } from "../../../files/inspection/image-header";
import { type HuffmanSpec, parseHuffmanSegments } from "./huffman";
import { UnrotatableImage } from "./unrotatable";

export const MAX_SIDE = 2048;

const STANDALONE = new Set([
	0x01, 0xd0, 0xd1, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7,
]);
const BASELINE_FRAMES = new Set([0xc0, 0xc1]);
const OTHER_FRAMES = new Set([
	0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const HUFFMAN_TABLE = 0xc4;
const QUANT_TABLE = 0xdb;
const RESTART_INTERVAL = 0xdd;
const START_OF_SCAN = 0xda;
const END_OF_IMAGE = 0xd9;
const EXIF = 0xe1;

export interface FrameComponent {
	id: number;
	h: number;
	v: number;
}

export interface ScanComponent {
	id: number;
	dcTable: number;
	acTable: number;
}

export interface ParsedJpeg {
	segments: Uint8Array[];
	sofIndex: number;
	sof: Uint8Array;
	prefixes: number[];
	quantIndexes: number[];
	huffmanIndexes: number[];
	huffman: Map<number, HuffmanSpec>;
	width: number;
	height: number;
	components: FrameComponent[];
	restartInterval: number;
	scanComponents: ScanComponent[];
	entropy: Uint8Array;
	tail: Uint8Array;
}

function unsupported(reason: string): never {
	throw new UnrotatableImage(reason);
}

// A Buffer's slice is a view, not a copy, so a Buffer input is copied to a plain Uint8Array first.
export function parseJpeg(input: Uint8Array): ParsedJpeg {
	const bytes = new Uint8Array(input);
	if (bytes[0] !== 0xff || bytes[1] !== 0xd8) unsupported("Not a JPEG file.");
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const segments: Uint8Array[] = [];
	const huffmanSegments: Uint8Array[] = [];
	const huffmanIndexes: number[] = [];
	let sofIndex = -1;
	let sof: Uint8Array = new Uint8Array();
	const prefixes: number[] = [];
	const quantIndexes: number[] = [];
	let restartInterval = 0;
	let from = 0;
	let offset = 2;

	for (;;) {
		if (offset + 2 > bytes.length || bytes[offset] !== 0xff) {
			unsupported("The JPEG structure is cut short.");
		}
		const marker = bytes[offset + 1]!;
		if (marker === 0xff || STANDALONE.has(marker)) {
			offset += marker === 0xff ? 1 : 2;
			continue;
		}
		if (marker === END_OF_IMAGE) unsupported("The JPEG has no image data.");
		if (offset + 4 > bytes.length) unsupported("A JPEG segment is cut short.");
		const length = view.getUint16(offset + 2);
		const end = offset + 2 + length;
		if (length < 2 || end > bytes.length) {
			unsupported("A JPEG segment is cut short.");
		}
		const segment = bytes.subarray(offset, end);
		if (marker === EXIF) requireUpright(segment);
		if (OTHER_FRAMES.has(marker)) {
			unsupported("Only baseline sequential JPEG can be turned.");
		}
		if (marker === HUFFMAN_TABLE) {
			huffmanIndexes.push(segments.length);
			huffmanSegments.push(segment);
		}
		if (marker === RESTART_INTERVAL)
			restartInterval = view.getUint16(offset + 4);
		if (BASELINE_FRAMES.has(marker)) {
			if (sofIndex >= 0) unsupported("The JPEG has more than one frame.");
			sofIndex = segments.length;
			sof = segment;
		}
		if (marker === QUANT_TABLE) quantIndexes.push(segments.length);
		prefixes.push(offset - from);
		segments.push(bytes.subarray(from, end));
		from = end;
		offset = end;

		if (marker === START_OF_SCAN) {
			return finish({
				bytes,
				segments,
				sofIndex,
				sof,
				prefixes,
				quantIndexes,
				huffmanIndexes,
				huffman: parseHuffmanSegments(huffmanSegments),
				restartInterval,
				scan: segment,
				entropyStart: end,
			});
		}
	}
}

function requireUpright(segment: Uint8Array): void {
	const orientation = readExifOrientation(segment.subarray(4));
	if (orientation !== null && orientation !== 1) {
		unsupported("The photo carries an EXIF orientation.");
	}
}

interface Collected {
	bytes: Uint8Array;
	segments: Uint8Array[];
	sofIndex: number;
	sof: Uint8Array;
	prefixes: number[];
	quantIndexes: number[];
	huffmanIndexes: number[];
	huffman: Map<number, HuffmanSpec>;
	restartInterval: number;
	scan: Uint8Array;
	entropyStart: number;
}

function finish(found: Collected): ParsedJpeg {
	const { bytes, segments, sofIndex, scan, entropyStart } = found;
	if (sofIndex < 0) unsupported("The JPEG has no frame header.");
	const frame = frameOf(found.sof);
	const scanComponents = scanOf(scan);
	if (scanComponents.length !== frame.components.length) {
		unsupported("Only a JPEG with one scan can be turned.");
	}
	let entropyEnd = entropyStart;
	while (
		entropyEnd + 1 < bytes.length &&
		!(
			bytes[entropyEnd] === 0xff &&
			bytes[entropyEnd + 1] !== 0 &&
			!(bytes[entropyEnd + 1]! >= 0xd0 && bytes[entropyEnd + 1]! <= 0xd7)
		)
	) {
		entropyEnd++;
	}
	const tail = bytes.subarray(entropyEnd);
	if (tail[1] !== END_OF_IMAGE) {
		unsupported("Only a JPEG with one scan can be turned.");
	}

	return {
		segments,
		sofIndex,
		sof: found.sof,
		prefixes: found.prefixes,
		quantIndexes: found.quantIndexes,
		huffmanIndexes: found.huffmanIndexes,
		huffman: found.huffman,
		...frame,
		restartInterval: found.restartInterval,
		scanComponents,
		entropy: bytes.subarray(entropyStart, entropyEnd),
		tail,
	};
}

function frameOf(sof: Uint8Array) {
	const view = new DataView(sof.buffer, sof.byteOffset, sof.byteLength);
	const count = sof[9] ?? 0;
	if (sof.length < 10 + count * 3)
		unsupported("The frame header is cut short.");
	if (sof[4] !== 8) unsupported("Only 8-bit JPEG can be turned.");
	const height = view.getUint16(5);
	const width = view.getUint16(7);
	if (width < 1 || height < 1) unsupported("The JPEG has no size.");
	if (Math.max(width, height) > MAX_SIDE) {
		unsupported("The JPEG is larger than a photo of the app.");
	}
	if (count !== 1 && count !== 3) {
		unsupported("Only gray and YCbCr JPEG can be turned.");
	}
	const components: FrameComponent[] = [];
	for (let index = 0; index < count; index++) {
		const sampling = sof[11 + index * 3]!;
		const h = count === 1 ? 1 : sampling >> 4;
		const v = count === 1 ? 1 : sampling & 15;
		if (h < 1 || h > 4 || v < 1 || v > 4) {
			unsupported("The sampling factors are invalid.");
		}
		components.push({ id: sof[10 + index * 3]!, h, v });
	}

	return { width, height, components };
}

function scanOf(scan: Uint8Array): ScanComponent[] {
	const count = scan[4] ?? 0;
	if (scan.length < 5 + count * 2 + 3)
		unsupported("The scan header is cut short.");
	const selectors = scan.subarray(5 + count * 2);
	if (selectors[0] !== 0 || selectors[1] !== 63 || selectors[2] !== 0) {
		unsupported("Only a baseline scan can be turned.");
	}
	const components: ScanComponent[] = [];
	for (let index = 0; index < count; index++) {
		const tables = scan[6 + index * 2]!;
		components.push({
			id: scan[5 + index * 2]!,
			dcTable: tables >> 4,
			acTable: tables & 15,
		});
	}

	return components;
}
