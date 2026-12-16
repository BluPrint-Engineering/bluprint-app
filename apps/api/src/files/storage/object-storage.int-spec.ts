import { randomUUID } from "node:crypto";
import { envSchema } from "../../lib/env";
import { ObjectStorage } from "./object-storage";

const JPEG_MAGIC = [0xff, 0xd8, 0xff, 0xe0];
const PAYLOAD = Buffer.from([
	...JPEG_MAGIC,
	...Buffer.from("rest of the file"),
]);

describe("ObjectStorage against the S3 emulator", () => {
	const storage = new ObjectStorage(envSchema.parse(process.env));
	const keys: string[] = [];

	function newKey(): string {
		const key = `object-storage-int-spec/${randomUUID()}`;
		keys.push(key);
		return key;
	}

	async function upload(key: string, contentType: string, signedAs: string) {
		return fetch(await storage.createUploadUrl(key, signedAs), {
			method: "PUT",
			headers: { "Content-Type": contentType },
			body: PAYLOAD,
		});
	}

	afterAll(async () => {
		await Promise.all(keys.map((key) => storage.remove(key)));
	});

	test("an uploaded file reports its size and first bytes", async () => {
		const key = newKey();

		const response = await upload(key, "image/jpeg", "image/jpeg");

		expect(response.status).toBe(200);
		expect(await storage.getSize(key)).toBe(PAYLOAD.length);
		expect(Array.from((await storage.getFirstBytes(key, 4)) ?? [])).toEqual(
			JPEG_MAGIC,
		);
	});

	test("the read link serves the uploaded bytes", async () => {
		const key = newKey();
		await upload(key, "image/jpeg", "image/jpeg");

		const response = await fetch(await storage.createReadUrl(key));

		expect(Buffer.from(await response.arrayBuffer())).toEqual(PAYLOAD);
	});

	test("an upload with another content type than the signed one is refused", async () => {
		const key = newKey();

		const response = await upload(key, "text/html", "image/jpeg");

		expect(response.ok).toBe(false);
		expect(await storage.getSize(key)).toBeNull();
	});

	test("a removed file is gone, and removing it again is harmless", async () => {
		const key = newKey();
		await upload(key, "image/jpeg", "image/jpeg");

		await storage.remove(key);
		await storage.remove(key);

		expect(await storage.getSize(key)).toBeNull();
		expect(await storage.getFirstBytes(key, 4)).toBeNull();
	});
});
