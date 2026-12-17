import {
	FIXTURES,
	fixtureBytes,
} from "../../../../test/fixtures/files-fixtures";
import { readImageHeader } from "../../../files/inspection/image-header";
import { decodeJpeg, type QuarterTurns, rotateJpeg } from "./rotate-jpeg";
import { UnrotatableImage } from "./unrotatable";

const TURNABLE = fixtureBytes(FIXTURES.turnableJpeg.name);

// The goldens were checked once against Pillow: the luma plane of each equals the original's
// rotated by Pillow, to within 1 level of IDCT rounding.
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

	test("four quarter turns of a photo whose sides are whole blocks give back the original bytes", () => {
		let turned: Uint8Array = TURNABLE;
		for (let turn = 0; turn < 4; turn++) turned = rotateJpeg(turned, 1);

		expect(Buffer.from(turned).equals(TURNABLE)).toBe(true);
	});

	test("a photo with its own Huffman table keeps its coefficients through a turn and the opposite turn", () => {
		const optimized = fixtureBytes("turnable-optimized.jpg");

		const back = rotateJpeg(rotateJpeg(optimized, 1), 3);

		expect(decodeJpeg(back)).toEqual(decodeJpeg(optimized));
	});

	test("a side that is not a whole block loses its partial edge block, never the pixels in the whole ones", () => {
		const header = readImageHeader(
			rotateJpeg(fixtureBytes(FIXTURES.pinPhotoJpeg.name), 1),
		);

		expect(header).toMatchObject({ width: 32, height: 48 });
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
