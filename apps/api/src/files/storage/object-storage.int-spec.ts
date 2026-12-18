import { randomUUID } from "node:crypto";
import { createServer as createHttpServer, type Server } from "node:http";
import { createServer, type Socket } from "node:net";
import { DeleteBucketCommand, S3Client } from "@aws-sdk/client-s3";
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

	test("a copy keeps the bytes and the content type, and copying a missing file answers false", async () => {
		const from = newKey();
		const to = newKey();
		await upload(from, "image/jpeg", "image/jpeg");

		const copied = await storage.copy(from, to);
		const missing = await storage.copy(newKey(), newKey());
		const response = await fetch(await storage.createReadUrl(to));

		expect(copied).toBe(true);
		expect(missing).toBe(false);
		expect(response.headers.get("content-type")).toBe("image/jpeg");
		expect(Buffer.from(await response.arrayBuffer())).toEqual(PAYLOAD);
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

describe("ObjectStorage creating a bucket that does not exist yet", () => {
	const env = {
		...envSchema.parse(process.env),
		S3_BUCKET: `race-${randomUUID().slice(0, 8)}`,
	};

	afterAll(async () => {
		const client = new S3Client({
			endpoint: env.S3_ENDPOINT as string,
			region: "auto",
			forcePathStyle: true,
			credentials: {
				accessKeyId: env.S3_ACCESS_KEY_ID as string,
				secretAccessKey: env.S3_SECRET_ACCESS_KEY as string,
			},
		});
		await client.send(new DeleteBucketCommand({ Bucket: env.S3_BUCKET }));
	});

	test("two instances starting together both succeed", async () => {
		const first = new ObjectStorage(env);
		const second = new ObjectStorage(env);

		const sizes = await Promise.all([
			first.getSize("missing"),
			second.getSize("missing"),
		]);

		expect(sizes).toEqual([null, null]);
	});
});

describe("ObjectStorage when creating the bucket answers an error", () => {
	const endpoints: Server[] = [];

	async function storageWhoseBucketCreation(
		answer: { status: number; code: string },
		{ createsBucket }: { createsBucket: boolean },
	): Promise<ObjectStorage> {
		let bucketExists = false;
		const endpoint = createHttpServer((request, response) => {
			if (request.method === "PUT" && request.url === "/raced/") {
				bucketExists = createsBucket;
				response.writeHead(answer.status, {
					"Content-Type": "application/xml",
				});
				response.end(
					`<?xml version="1.0" encoding="UTF-8"?><Error><Code>${answer.code}</Code><Message>${answer.code}</Message></Error>`,
				);
				return;
			}
			const found = request.url === "/raced/" && bucketExists;
			response.writeHead(found ? 200 : 404).end();
		});
		endpoints.push(endpoint);
		await new Promise<void>((listening) =>
			endpoint.listen(0, "127.0.0.1", listening),
		);
		const { port } = endpoint.address() as { port: number };
		return new ObjectStorage({
			...envSchema.parse(process.env),
			S3_ENDPOINT: `http://127.0.0.1:${port}`,
			S3_BUCKET: "raced",
		});
	}

	afterEach(async () => {
		for (const endpoint of endpoints.splice(0)) {
			endpoint.closeAllConnections();
			await new Promise((closed) => endpoint.close(closed));
		}
	});

	test("a creation answered NoSuchBucket while another instance creates the bucket still starts", async () => {
		const storage = await storageWhoseBucketCreation(
			{ status: 404, code: "NoSuchBucket" },
			{ createsBucket: true },
		);

		await expect(storage.getSize("missing")).resolves.toBeNull();
	});

	test("a creation refused while the bucket stays missing fails with the refusal", async () => {
		const storage = await storageWhoseBucketCreation(
			{ status: 403, code: "AccessDenied" },
			{ createsBucket: false },
		);

		await expect(storage.getSize("missing")).rejects.toMatchObject({
			name: "AccessDenied",
		});
	});
});

describe("ObjectStorage against a bucket that never answers", () => {
	const held: Socket[] = [];
	const silent = createServer((socket) => held.push(socket));

	beforeAll(async () => {
		await new Promise<void>((listening) =>
			silent.listen(0, "127.0.0.1", listening),
		);
	});

	afterAll(async () => {
		for (const socket of held) socket.destroy();
		await new Promise((closed) => silent.close(closed));
	});

	test("a removal given a deadline gives up when it passes", async () => {
		const { port } = silent.address() as { port: number };
		const storage = new ObjectStorage({
			...envSchema.parse(process.env),
			NODE_ENV: "production",
			S3_ENDPOINT: `http://127.0.0.1:${port}`,
		});
		const startedAt = Date.now();

		await expect(
			storage.remove("never-answered", AbortSignal.timeout(300)),
		).rejects.toMatchObject({ name: "AbortError" });

		expect(held.length).toBeGreaterThan(0);
		expect(Date.now() - startedAt).toBeLessThan(5_000);
	});
});
