import { expect, test } from "vitest";
import { fileUrl } from "./fileUrl";

test("points an image at the API route that opens the file", () => {
	expect(fileUrl("0190a000-0000-7000-8000-00000000f11e")).toBe(
		"/api/files/0190a000-0000-7000-8000-00000000f11e",
	);
});
