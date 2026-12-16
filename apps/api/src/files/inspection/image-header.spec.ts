import { FIXTURES, fixtureBytes } from "../../../test/fixtures/files-fixtures";
import { readImageHeader } from "./image-header";

const PIN_PHOTO_FRAME_OFFSET = 158;

describe("readImageHeader, which the confirm uses to check type, width and height (#466)", () => {
	test("reads a PNG plan's width and height", () => {
		const { name, width, height } = FIXTURES.planPng;

		expect(readImageHeader(fixtureBytes(name))).toEqual({
			contentType: "image/png",
			width,
			height,
		});
	});

	test("reads a JPEG photo's width and height", () => {
		const { name, width, height } = FIXTURES.pinPhotoJpeg;

		expect(readImageHeader(fixtureBytes(name))).toEqual({
			contentType: "image/jpeg",
			width,
			height,
		});
	});

	test("turns a camera JPEG whose orientation says it is sideways, as a browser shows it", () => {
		const { name, width, height } = FIXTURES.cameraJpegTurned;

		expect(readImageHeader(fixtureBytes(name))).toEqual({
			contentType: "image/jpeg",
			width,
			height,
		});
	});

	test("does not take a PDF for an image", () => {
		expect(readImageHeader(fixtureBytes(FIXTURES.planPdf.name))).toBeNull();
	});

	test("answers nothing when the bytes read end before the JPEG's frame header", () => {
		const bytes = fixtureBytes(FIXTURES.pinPhotoJpeg.name).subarray(
			0,
			PIN_PHOTO_FRAME_OFFSET + 4,
		);

		expect(readImageHeader(bytes)).toBeNull();
	});
});
