import { UnrotatableImage } from "./unrotatable";

const MAX_CODE_LENGTH = 16;

export interface HuffmanSpec {
	counts: Uint8Array;
	symbols: Uint8Array;
}

export interface DecodeTable {
	maxCode: Int32Array;
	minCode: Int32Array;
	firstSymbol: Int32Array;
	symbols: Uint8Array;
}

export interface EncodeTable {
	codes: Uint16Array;
	sizes: Uint8Array;
}

export function decodeTableOf({ counts, symbols }: HuffmanSpec): DecodeTable {
	const maxCode = new Int32Array(MAX_CODE_LENGTH + 1).fill(-1);
	const minCode = new Int32Array(MAX_CODE_LENGTH + 1);
	const firstSymbol = new Int32Array(MAX_CODE_LENGTH + 1);
	let code = 0;
	let next = 0;
	for (let length = 1; length <= MAX_CODE_LENGTH; length++) {
		const count = counts[length - 1]!;
		firstSymbol[length] = next;
		minCode[length] = code;
		code += count;
		next += count;
		if (count > 0) maxCode[length] = code - 1;
		code <<= 1;
	}

	return { maxCode, minCode, firstSymbol, symbols };
}

export function encodeTableOf({ counts, symbols }: HuffmanSpec): EncodeTable {
	const codes = new Uint16Array(256);
	const sizes = new Uint8Array(256);
	let code = 0;
	let next = 0;
	for (let length = 1; length <= MAX_CODE_LENGTH; length++) {
		for (let index = 0; index < counts[length - 1]!; index++) {
			const symbol = symbols[next++]!;
			codes[symbol] = code++;
			sizes[symbol] = length;
		}
		code <<= 1;
	}

	return { codes, sizes };
}

export function covers(table: EncodeTable, used: Uint32Array): boolean {
	return used.every((count, symbol) => count === 0 || table.sizes[symbol]! > 0);
}

export function parseHuffmanSegments(
	segments: Uint8Array[],
): Map<number, HuffmanSpec> {
	const specs = new Map<number, HuffmanSpec>();
	for (const segment of segments) {
		let offset = 4;
		while (offset < segment.length) {
			const id = segment[offset]!;
			const counts = segment.slice(offset + 1, offset + 1 + MAX_CODE_LENGTH);
			const total = counts.reduce((sum, count) => sum + count, 0);
			const start = offset + 1 + MAX_CODE_LENGTH;
			if (counts.length < MAX_CODE_LENGTH || start + total > segment.length) {
				throw new UnrotatableImage("A Huffman table is cut short.");
			}
			specs.set(id, { counts, symbols: segment.slice(start, start + total) });
			offset = start + total;
		}
	}

	return specs;
}

export function huffmanSegment(specs: Map<number, HuffmanSpec>): Uint8Array {
	const payload: number[] = [];
	for (const [id, { counts, symbols }] of specs) {
		payload.push(id, ...counts, ...symbols);
	}
	const length = payload.length + 2;

	return Uint8Array.from([0xff, 0xc4, length >> 8, length & 0xff, ...payload]);
}

// Annex K.2 of ITU-T T.81, as in libjpeg's jpeg_gen_optimal_table: symbol 256 is a reserved
// all-ones guard that is dropped from the lengths afterwards.
export function optimalSpec(used: Uint32Array): HuffmanSpec {
	const frequency = new Float64Array(257);
	used.forEach((count, symbol) => {
		frequency[symbol] = count;
	});
	frequency[256] = 1;
	const sizes = new Int32Array(257);
	const others = new Int32Array(257).fill(-1);

	for (;;) {
		const first = rarest(frequency, -1);
		const second = rarest(frequency, first);
		if (second < 0) break;
		frequency[first]! += frequency[second]!;
		frequency[second] = 0;
		let tail = first;
		sizes[tail]!++;
		while (others[tail]! >= 0) {
			tail = others[tail]!;
			sizes[tail]!++;
		}
		others[tail] = second;
		tail = second;
		sizes[tail]!++;
		while (others[tail]! >= 0) {
			tail = others[tail]!;
			sizes[tail]!++;
		}
	}

	return specFromSizes(sizes);
}

function rarest(frequency: Float64Array, except: number): number {
	let found = -1;
	let lowest = Number.POSITIVE_INFINITY;
	for (let symbol = 0; symbol <= 256; symbol++) {
		const count = frequency[symbol]!;
		if (count > 0 && count <= lowest && symbol !== except) {
			lowest = count;
			found = symbol;
		}
	}

	return found;
}

function specFromSizes(sizes: Int32Array): HuffmanSpec {
	const bits = new Int32Array(33);
	for (const size of sizes) if (size > 0) bits[size]!++;
	for (let length = 32; length > MAX_CODE_LENGTH; length--) {
		while (bits[length]! > 0) {
			let shorter = length - 2;
			while (bits[shorter] === 0) shorter--;
			bits[length]! -= 2;
			bits[length - 1]!++;
			bits[shorter + 1]! += 2;
			bits[shorter]!--;
		}
	}
	let longest = MAX_CODE_LENGTH;
	while (bits[longest] === 0) longest--;
	bits[longest]!--;

	const symbols: number[] = [];
	for (let length = 1; length <= 32; length++) {
		for (let symbol = 0; symbol < 256; symbol++) {
			if (sizes[symbol] === length) symbols.push(symbol);
		}
	}

	return {
		counts: Uint8Array.from(bits.subarray(1, MAX_CODE_LENGTH + 1)),
		symbols: Uint8Array.from(symbols),
	};
}
