import { type Picture, newGrid, rotate } from "./block-grid";
import {
	covers,
	decodeTableOf,
	encodeTableOf,
	type HuffmanSpec,
	huffmanSegment,
	optimalSpec,
} from "./huffman";
import { type ParsedJpeg, parseJpeg } from "./jpeg-structure";
import {
	type ComponentTables,
	countSymbols,
	decodeScan,
	encodeScan,
	mcuCount,
	ZIGZAG,
} from "./scan";
import { UnrotatableImage } from "./unrotatable";

const DC_CLASS = 0x00;
const AC_CLASS = 0x10;

export type QuarterTurns = 1 | 2 | 3;

export function decodeJpeg(bytes: Uint8Array): Picture {
	return decoded(parseJpeg(bytes)).picture;
}

export function rotateJpeg(bytes: Uint8Array, quarterTurns: QuarterTurns) {
	const { parsed, picture } = decoded(parseJpeg(bytes));

	return assemble(parsed, rotate(picture, quarterTurns), quarterTurns);
}

function decoded(parsed: ParsedJpeg) {
	const picture = emptyPicture(parsed);
	decodeScan(
		picture,
		restartChunks(parsed.entropy),
		parsed.restartInterval,
		tablesOf(parsed, decodeTableOf),
	);

	return { parsed, picture };
}

function emptyPicture({ width, height, components }: ParsedJpeg): Picture {
	const picture: Picture = {
		width,
		height,
		planes: components.map((component) => ({
			...component,
			grid: newGrid(0, 0),
		})),
	};
	const { x, y } = mcuCount(picture);
	picture.planes.forEach((plane) => {
		plane.grid = newGrid(x * plane.h, y * plane.v);
	});

	return picture;
}

function specOf(parsed: ParsedJpeg, id: number): HuffmanSpec {
	const spec = parsed.huffman.get(id);
	if (!spec) throw new UnrotatableImage("A Huffman table is missing.");

	return spec;
}

function tablesOf<T>(
	parsed: ParsedJpeg,
	build: (spec: HuffmanSpec) => T,
): ComponentTables<T>[] {
	return parsed.components.map(({ id }) => {
		const scan = parsed.scanComponents.find((entry) => entry.id === id);
		if (!scan) throw new UnrotatableImage("A component is not in the scan.");

		return {
			dc: build(specOf(parsed, DC_CLASS | scan.dcTable)),
			ac: build(specOf(parsed, AC_CLASS | scan.acTable)),
		};
	});
}

function restartChunks(entropy: Uint8Array): Uint8Array[] {
	const chunks: Uint8Array[] = [];
	let current: number[] = [];
	for (let index = 0; index < entropy.length; index++) {
		const byte = entropy[index]!;
		const next = entropy[index + 1];
		if (byte === 0xff && next !== undefined && next >= 0xd0 && next <= 0xd7) {
			chunks.push(Uint8Array.from(current));
			current = [];
			index++;
		} else if (byte === 0xff && next === 0) {
			current.push(0xff);
			index++;
		} else {
			current.push(byte);
		}
	}
	chunks.push(Uint8Array.from(current));

	return chunks;
}

function assemble(
	parsed: ParsedJpeg,
	turned: Picture,
	quarterTurns: QuarterTurns,
): Uint8Array {
	const { specs, replaced } = chooseTables(parsed, turned);
	const encoders = tablesOf({ ...parsed, huffman: specs }, encodeTableOf);
	const entropy = encodeScan(turned, parsed.restartInterval, encoders);
	const segments = [...parsed.segments];
	segments[parsed.sofIndex] = concatenate([
		parsed.segments[parsed.sofIndex]!.subarray(
			0,
			parsed.prefixes[parsed.sofIndex],
		),
		frameHeader(parsed.sof, turned),
	]);
	if (replaced) {
		parsed.huffmanIndexes.forEach((index, order) => {
			segments[index] = order === 0 ? huffmanSegment(specs) : new Uint8Array();
		});
	}

	if (quarterTurns % 2 === 1) {
		for (const index of parsed.quantIndexes) {
			segments[index] = transposedQuantTables(
				segments[index]!,
				parsed.prefixes[index]!,
			);
		}
	}

	return concatenate([...segments, entropy, parsed.tail]);
}

function chooseTables(parsed: ParsedJpeg, turned: Picture) {
	const used = new Map<number, Uint32Array>();
	const counts = countSymbols(turned);
	parsed.components.forEach(({ id }, plane) => {
		const scan = parsed.scanComponents.find((entry) => entry.id === id)!;
		for (const [key, symbols] of [
			[DC_CLASS | scan.dcTable, counts[plane]!.dc],
			[AC_CLASS | scan.acTable, counts[plane]!.ac],
		] as const) {
			const merged = used.get(key) ?? new Uint32Array(256);
			symbols.forEach((count, symbol) => {
				merged[symbol]! += count;
			});
			used.set(key, merged);
		}
	});
	const kept = [...used].every(([key, symbols]) =>
		covers(encodeTableOf(specOf(parsed, key)), symbols),
	);
	if (kept) return { specs: parsed.huffman, replaced: false };

	return {
		specs: new Map(
			[...used].map(([key, symbols]) => [key, optimalSpec(symbols)] as const),
		),
		replaced: true,
	};
}

function frameHeader(original: Uint8Array, turned: Picture): Uint8Array {
	const frame = original.slice();
	frame[5] = turned.height >> 8;
	frame[6] = turned.height & 0xff;
	frame[7] = turned.width >> 8;
	frame[8] = turned.width & 0xff;
	turned.planes.forEach(({ h, v }, index) => {
		const at = 11 + index * 3;
		frame[at] =
			turned.planes.length === 1 ? swapNibbles(frame[at]!) : (h << 4) | v;
	});

	return frame;
}

// The quantization tables are stored in zigzag order; a transposed block is dequantized with the
// transposed table, or its coefficients scale wrongly.
function transposedQuantTables(
	segment: Uint8Array,
	prefix: number,
): Uint8Array {
	const bytes = segment.slice();
	let offset = prefix + 4;
	while (offset < bytes.length) {
		const width = bytes[offset]! >> 4 === 0 ? 1 : 2;
		const entries = bytes.slice(offset + 1, offset + 1 + 64 * width);
		if (entries.length < 64 * width) {
			throw new UnrotatableImage("A quantization table is cut short.");
		}
		for (let index = 0; index < 64; index++) {
			const natural = ZIGZAG[index]!;
			const source = ZIGZAG.indexOf(((natural & 7) << 3) | (natural >> 3));
			for (let byte = 0; byte < width; byte++) {
				bytes[offset + 1 + index * width + byte] =
					entries[source * width + byte]!;
			}
		}
		offset += 1 + 64 * width;
	}

	return bytes;
}

function swapNibbles(byte: number): number {
	return ((byte & 15) << 4) | (byte >> 4);
}

function concatenate(parts: Uint8Array[]): Uint8Array {
	const bytes = new Uint8Array(
		parts.reduce((sum, part) => sum + part.length, 0),
	);
	let offset = 0;
	for (const part of parts) {
		bytes.set(part, offset);
		offset += part.length;
	}

	return bytes;
}
