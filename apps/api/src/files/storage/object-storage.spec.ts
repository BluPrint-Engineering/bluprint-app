import { ObjectStorage } from "./object-storage";
import { StorageNotConfiguredError } from "./storage-config";

const CONFIGURED = {
	NODE_ENV: "production",
	S3_ENDPOINT: "http://storage.internal:8333",
	S3_BUCKET: "bluprint",
	S3_ACCESS_KEY_ID: "key-id",
	S3_SECRET_ACCESS_KEY: "key-secret",
};

describe("ObjectStorage without configuration", () => {
	test("fails naming every missing variable", async () => {
		const storage = new ObjectStorage({});

		const failure = storage.createReadUrl("a");

		await expect(failure).rejects.toBeInstanceOf(StorageNotConfiguredError);
		await expect(failure).rejects.toThrow(
			"S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY",
		);
	});

	test("names only the variable that is missing", async () => {
		const storage = new ObjectStorage({ ...CONFIGURED, S3_BUCKET: undefined });

		await expect(storage.getSize("a")).rejects.toMatchObject({
			missing: ["S3_BUCKET"],
		});
	});
});

describe("ObjectStorage signed links", () => {
	const storage = new ObjectStorage(CONFIGURED);

	test("the upload link lasts 5 minutes and signs the content type", async () => {
		const url = new URL(await storage.createUploadUrl("pin/1", "image/jpeg"));

		expect(url.origin).toBe("http://storage.internal:8333");
		expect(url.pathname).toBe("/bluprint/pin/1");
		expect(url.searchParams.get("X-Amz-Expires")).toBe("300");
		expect(url.searchParams.get("X-Amz-SignedHeaders")).toContain(
			"content-type",
		);
	});

	test("the upload link asks for no checksum a browser cannot send", async () => {
		const url = new URL(await storage.createUploadUrl("pin/1", "image/jpeg"));

		expect([...url.searchParams.keys()].join(" ")).not.toMatch(/checksum/i);
	});

	test("the read link is the same all hour long, so a browser reuses the image (#466)", async () => {
		const early = await storage.createReadUrl(
			"pin/1",
			new Date("2026-12-16T06:00:00Z"),
		);
		const late = await storage.createReadUrl(
			"pin/1",
			new Date("2026-12-16T06:59:59Z"),
		);

		expect(late).toBe(early);
	});

	test("the read link changes when the hour turns", async () => {
		const before = await storage.createReadUrl(
			"pin/1",
			new Date("2026-12-16T06:59:59Z"),
		);
		const after = await storage.createReadUrl(
			"pin/1",
			new Date("2026-12-16T07:00:00Z"),
		);

		expect(after).not.toBe(before);
	});

	test("a read link handed out in the hour's last second still opens for 5 minutes", async () => {
		const url = new URL(
			await storage.createReadUrl("pin/1", new Date("2026-12-16T06:59:59Z")),
		);

		expect(url.searchParams.get("X-Amz-Date")).toBe("20261216T060000Z");
		expect(url.searchParams.get("X-Amz-Expires")).toBe("3900");
	});

	test("links point at the public endpoint when one is set", async () => {
		const withPublic = new ObjectStorage({
			...CONFIGURED,
			S3_PUBLIC_ENDPOINT: "https://files.example.com",
		});

		const url = new URL(await withPublic.createReadUrl("pin/1"));

		expect(url.origin).toBe("https://files.example.com");
	});
});
