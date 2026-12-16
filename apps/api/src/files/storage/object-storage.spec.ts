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

	test("the read link lasts 1 hour", async () => {
		const url = new URL(await storage.createReadUrl("pin/1"));

		expect(url.searchParams.get("X-Amz-Expires")).toBe("3600");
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
