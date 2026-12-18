import { z } from "zod";
import { imageOf, photoIdOf } from "./profile-photo-keys";
import { uuidV7 } from "./uuid-v7";

describe("the address of a profile photo", () => {
	test("gives back the id it was made from", () => {
		const id = "0190a000-0000-7000-8000-000000000001";

		expect(imageOf(id)).toBe(`/api/profile-photos/${id}`);
		expect(photoIdOf(imageOf(id))).toBe(id);
	});

	test.each([
		null,
		undefined,
		"https://example.com/me.jpg",
		"/api/profile-photos/not-an-id",
		"/api/profile-photos/0190a000-0000-7000-8000-000000000001/extra",
	])("%s is no profile photo", (image) => {
		expect(photoIdOf(image)).toBeNull();
	});
});

describe("uuidV7", () => {
	test("is a UUID v7 carrying its millisecond", () => {
		const id = uuidV7(Date.UTC(2026, 11, 17, 12, 0, 0));

		expect(z.uuidv7().safeParse(id).success).toBe(true);
		expect(id.startsWith("01a283df-9e00")).toBe(true);
	});

	test("sorts by time", () => {
		const earlier = uuidV7(Date.UTC(2026, 0, 1));
		const later = uuidV7(Date.UTC(2026, 11, 1));

		expect(earlier < later).toBe(true);
	});
});
