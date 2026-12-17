import type { Picture } from "./block-grid";
import { mcuSize } from "./block-grid";
import { type DecodeTable, type EncodeTable } from "./huffman";
import { UnrotatableImage } from "./unrotatable";

export const ZIGZAG = Uint8Array.from([
	0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40,
	48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29,
	22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54,
	47, 55, 62, 63,
]);

export interface ComponentTables<T> {
	dc: T;
	ac: T;
}

export function mcuCount(picture: Picture): { x: number; y: number } {
	const mcu = mcuSize(picture.planes);

	return {
		x: Math.ceil(picture.width / mcu.x),
		y: Math.ceil(picture.height / mcu.y),
	};
}

export function forEachBlock(
	picture: Picture,
	visit: (plane: number, offset: number, mcu: number) => void,
): void {
	const { x: mcusX, y: mcusY } = mcuCount(picture);
	for (let mcu = 0; mcu < mcusX * mcusY; mcu++) {
		const mx = mcu % mcusX;
		const my = Math.floor(mcu / mcusX);
		picture.planes.forEach(({ h, v, grid }, plane) => {
			for (let by = 0; by < v; by++) {
				for (let bx = 0; bx < h; bx++) {
					const row = my * v + by;
					const column = mx * h + bx;
					visit(plane, (row * grid.blocksX + column) * 64, mcu);
				}
			}
		});
	}
}

class BitReader {
	private position = 0;
	private buffer = 0;
	private count = 0;

	constructor(private readonly bytes: Uint8Array) {}

	bit(): number {
		if (this.count === 0) {
			if (this.position >= this.bytes.length) {
				throw new UnrotatableImage("The image data ends too early.");
			}
			this.buffer = this.bytes[this.position++]!;
			this.count = 8;
		}
		this.count--;

		return (this.buffer >> this.count) & 1;
	}

	bits(length: number): number {
		let value = 0;
		for (let index = 0; index < length; index++)
			value = (value << 1) | this.bit();

		return value;
	}
}

function symbolOf(reader: BitReader, table: DecodeTable): number {
	let code = reader.bit();
	for (let length = 1; length <= 16; length++) {
		if (code <= table.maxCode[length]!) {
			const index = table.firstSymbol[length]! + code - table.minCode[length]!;
			const symbol = table.symbols[index];
			if (symbol === undefined) break;

			return symbol;
		}
		code = (code << 1) | reader.bit();
	}
	throw new UnrotatableImage("The image data has an invalid code.");
}

function extend(value: number, size: number): number {
	return value < 1 << (size - 1) ? value - (1 << size) + 1 : value;
}

function decodeBlock(
	reader: BitReader,
	tables: ComponentTables<DecodeTable>,
	target: Int16Array,
	offset: number,
	previousDc: number,
): number {
	const dcSize = symbolOf(reader, tables.dc);
	if (dcSize > 11)
		throw new UnrotatableImage("The image data has an invalid code.");
	const dc =
		previousDc + (dcSize === 0 ? 0 : extend(reader.bits(dcSize), dcSize));
	target[offset] = dc;
	for (let index = 1; index < 64;) {
		const symbol = symbolOf(reader, tables.ac);
		const size = symbol & 15;
		if (size === 0) {
			if (symbol >> 4 !== 15) break;
			index += 16;
			continue;
		}
		index += symbol >> 4;
		if (index > 63)
			throw new UnrotatableImage("The image data has an invalid code.");
		target[offset + ZIGZAG[index]!] = extend(reader.bits(size), size);
		index++;
	}

	return dc;
}

export function decodeScan(
	picture: Picture,
	chunks: Uint8Array[],
	restartInterval: number,
	tables: ComponentTables<DecodeTable>[],
): void {
	const { x, y } = mcuCount(picture);
	const total = x * y;
	const interval = restartInterval || total;
	if (chunks.length !== Math.ceil(total / interval)) {
		throw new UnrotatableImage(
			"The restart markers do not match the image size.",
		);
	}
	let reader = new BitReader(chunks[0]!);
	let predictors = new Int32Array(picture.planes.length);
	let lastMcu = 0;
	forEachBlock(picture, (plane, offset, mcu) => {
		if (mcu !== lastMcu && mcu % interval === 0) {
			reader = new BitReader(chunks[mcu / interval]!);
			predictors = new Int32Array(picture.planes.length);
		}
		lastMcu = mcu;
		predictors[plane] = decodeBlock(
			reader,
			tables[plane]!,
			picture.planes[plane]!.grid.coefficients,
			offset,
			predictors[plane]!,
		);
	});
}

export class BitWriter {
	private bytes = new Uint8Array(1 << 16);
	private length = 0;
	private accumulator = 0;
	private pending = 0;

	put(code: number, size: number): void {
		this.accumulator = (this.accumulator << size) | code;
		this.pending += size;
		while (this.pending >= 8) {
			this.pending -= 8;
			const byte = (this.accumulator >> this.pending) & 0xff;
			this.push(byte);
			if (byte === 0xff) this.push(0);
		}
		this.accumulator &= (1 << this.pending) - 1;
	}

	alignWithOnes(): void {
		if (this.pending > 0)
			this.put((1 << (8 - this.pending)) - 1, 8 - this.pending);
	}

	marker(code: number): void {
		this.push(0xff);
		this.push(code);
	}

	result(): Uint8Array {
		return this.bytes.slice(0, this.length);
	}

	private push(byte: number): void {
		if (this.length === this.bytes.length) {
			const grown = new Uint8Array(this.bytes.length * 2);
			grown.set(this.bytes);
			this.bytes = grown;
		}
		this.bytes[this.length++] = byte;
	}
}

function sizeOf(value: number): number {
	return value === 0 ? 0 : 32 - Math.clz32(Math.abs(value));
}

function putValue(writer: BitWriter, value: number, size: number): void {
	if (size > 0) writer.put(value < 0 ? value + (1 << size) - 1 : value, size);
}

function symbolsOfBlock(
	source: Int16Array,
	offset: number,
	previousDc: number,
	emit: (
		table: "dc" | "ac",
		symbol: number,
		value: number,
		size: number,
	) => void,
): number {
	const dc = source[offset]!;
	const difference = dc - previousDc;
	const dcSize = sizeOf(difference);
	emit("dc", dcSize, difference, dcSize);
	let run = 0;
	for (let index = 1; index < 64; index++) {
		const value = source[offset + ZIGZAG[index]!]!;
		if (value === 0) {
			run++;
			continue;
		}
		for (; run > 15; run -= 16) emit("ac", 0xf0, 0, 0);
		const size = sizeOf(value);
		emit("ac", (run << 4) | size, value, size);
		run = 0;
	}
	if (run > 0) emit("ac", 0x00, 0, 0);

	return dc;
}

export function countSymbols(picture: Picture): ComponentTables<Uint32Array>[] {
	const counts = picture.planes.map(() => ({
		dc: new Uint32Array(256),
		ac: new Uint32Array(256),
	}));
	const predictors = new Int32Array(picture.planes.length);
	forEachBlock(picture, (plane, offset) => {
		predictors[plane] = symbolsOfBlock(
			picture.planes[plane]!.grid.coefficients,
			offset,
			predictors[plane]!,
			(table, symbol) => counts[plane]![table][symbol]!++,
		);
	});

	return counts;
}

export function encodeScan(
	picture: Picture,
	restartInterval: number,
	tables: ComponentTables<EncodeTable>[],
): Uint8Array {
	const writer = new BitWriter();
	let predictors = new Int32Array(picture.planes.length);
	let lastMcu = 0;
	let restarts = 0;
	forEachBlock(picture, (plane, offset, mcu) => {
		if (mcu !== lastMcu && restartInterval > 0 && mcu % restartInterval === 0) {
			writer.alignWithOnes();
			writer.marker(0xd0 + (restarts++ % 8));
			predictors = new Int32Array(picture.planes.length);
		}
		lastMcu = mcu;
		const own = tables[plane]!;
		predictors[plane] = symbolsOfBlock(
			picture.planes[plane]!.grid.coefficients,
			offset,
			predictors[plane]!,
			(table, symbol, value, size) => {
				writer.put(own[table].codes[symbol]!, own[table].sizes[symbol]!);
				putValue(writer, value, size);
			},
		);
	});
	writer.alignWithOnes();

	return writer.result();
}
