import {
	FIXTURES,
	fixtureBytes,
} from "../../../../test/fixtures/files-fixtures";
import { readImageHeader } from "../../../files/inspection/image-header";
import { decodeJpeg, type QuarterTurns, rotateJpeg } from "./rotate-jpeg";
import { UnrotatableImage } from "./unrotatable";

const TURNABLE = fixtureBytes(FIXTURES.turnableJpeg.name);

function withExifOrientation(
	jpeg: Uint8Array,
	orientation: number,
): Uint8Array {
	const tiff = Buffer.from([
		0x4d,
		0x4d,
		0x00,
		0x2a,
		0x00,
		0x00,
		0x00,
		0x08,
		0x00,
		0x01,
		0x01,
		0x12,
		0x00,
		0x03,
		0x00,
		0x00,
		0x00,
		0x01,
		0x00,
		orientation,
		0x00,
		0x00,
		0x00,
		0x00,
		0x00,
		0x00,
	]);
	const payload = Buffer.concat([Buffer.from("Exif\0\0"), tiff]);
	const segment = Buffer.alloc(4);
	segment.writeUInt16BE(0xffe1, 0);
	segment.writeUInt16BE(payload.length + 2, 2);

	return Buffer.concat([
		jpeg.subarray(0, 2),
		segment,
		payload,
		jpeg.subarray(2),
	]);
}

const GOLDEN: Array<[QuarterTurns, string]> = [
	[1, "turnable-90.jpg"],
	[2, "turnable-180.jpg"],
	[3, "turnable-270.jpg"],
];

describe("turning a JPEG without re-encoding it", () => {
	test.each(GOLDEN)(
		"%i clockwise quarter turn(s) of a baseline photo give the golden file",
		(turns, golden) => {
			const turned = rotateJpeg(TURNABLE, turns);

			expect(Buffer.from(turned).equals(fixtureBytes(golden))).toBe(true);
		},
	);

	test("a quarter turn swaps the sides the header reports", () => {
		const header = readImageHeader(rotateJpeg(TURNABLE, 1));

		expect(header).toEqual({
			contentType: "image/jpeg",
			width: FIXTURES.turnableJpeg.height,
			height: FIXTURES.turnableJpeg.width,
		});
	});

	test("four quarter turns of a photo whose sides are whole blocks and whose Huffman table covers every turn give back the original bytes", () => {
		let turned: Uint8Array = TURNABLE;
		for (let turn = 0; turn < 4; turn++) turned = rotateJpeg(turned, 1);

		expect(Buffer.from(turned).equals(TURNABLE)).toBe(true);
	});

	test("a photo with its own Huffman table keeps its coefficients through a turn and the opposite turn", () => {
		const optimized = fixtureBytes("turnable-optimized.jpg");

		const back = rotateJpeg(rotateJpeg(optimized, 1), 3);

		expect(decodeJpeg(back)).toEqual(decodeJpeg(optimized));
	});

	test("a side that is not a whole block loses its partial edge block and keeps the blocks inside it exactly", () => {
		const turned = rotateJpeg(fixtureBytes(FIXTURES.pinPhotoJpeg.name), 1);

		expect(readImageHeader(turned)).toMatchObject({ width: 32, height: 48 });
		expect(Buffer.from(turned).equals(fixtureBytes("pin-photo-90.jpg"))).toBe(
			true,
		);
	});

	test("refuses a baseline JPEG whose EXIF orientation is not 1, which a viewer would apply a second time", () => {
		expect(() => rotateJpeg(withExifOrientation(TURNABLE, 6), 1)).toThrow(
			/EXIF orientation/,
		);
		expect(() => rotateJpeg(withExifOrientation(TURNABLE, 1), 1)).not.toThrow();
	});

	test("refuses a photo larger than the 2048 px side the app produces", () => {
		const wide = Buffer.from(TURNABLE);
		const sof = wide.indexOf(Buffer.from([0xff, 0xc0]));
		wide.writeUInt16BE(2049, sof + 7);

		expect(() => rotateJpeg(wide, 1)).toThrow(/larger than a photo/);
	});

	test.each([
		[
			"a progressive JPEG with an EXIF orientation",
			FIXTURES.cameraJpegTurned.name,
		],
		["a PNG", FIXTURES.planPng.name],
	])("refuses %s", (_label, name) => {
		expect(() => rotateJpeg(fixtureBytes(name), 1)).toThrow(UnrotatableImage);
	});
});
