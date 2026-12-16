import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

const SIGNED_SIZE = 16;
const CONTENT_TYPE = "text/plain";
const API_DIR = resolve(import.meta.dirname, "../../apps/api");
// The codes S3 and R2 give a body whose length breaks the signed Content-Length; any other
// failure (a dropped connection, a wrong key, a 5xx) says nothing about the size.
const SIZE_REFUSALS = new Set(["SignatureDoesNotMatch", "EntityTooLarge"]);

// The SDK is a dependency of apps/api only; Bun's isolated install keeps it out of the root node_modules.
const { S3Client, PutObjectCommand, DeleteObjectCommand } = await import(
	Bun.resolveSync("@aws-sdk/client-s3", API_DIR)
);
const { getSignedUrl } = await import(
	Bun.resolveSync("@aws-sdk/s3-request-presigner", API_DIR)
);

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) throw new Error(`set ${name}`);
	return value;
}

const bucket = requireEnv("S3_BUCKET");
const client = new S3Client({
	endpoint: requireEnv("S3_ENDPOINT"),
	region: "auto",
	forcePathStyle: true,
	credentials: {
		accessKeyId: requireEnv("S3_ACCESS_KEY_ID"),
		secretAccessKey: requireEnv("S3_SECRET_ACCESS_KEY"),
	},
	// The SDK's default signs a CRC32 checksum into the upload link, which a bare PUT of the body cannot satisfy.
	requestChecksumCalculation: "WHEN_REQUIRED",
});

// Every key a PUT was sent to, landed or not: a connection that drops after the store wrote
// the object leaves no answer to tell.
const attempted: string[] = [];

async function uploadSignedFor(key: string, bytes: number): Promise<Response> {
	const url: string = await getSignedUrl(
		client,
		new PutObjectCommand({
			Bucket: bucket,
			Key: key,
			ContentType: CONTENT_TYPE,
			ContentLength: SIGNED_SIZE,
		}),
		{
			expiresIn: 60,
			signableHeaders: new Set(["content-type", "content-length"]),
		},
	);
	const signed = new URL(url).searchParams.get("X-Amz-SignedHeaders") ?? "";
	if (!signed.split(";").includes("content-length")) {
		throw new Error(
			`the link does not sign content-length (signed: ${signed})`,
		);
	}
	attempted.push(key);
	return fetch(url, {
		method: "PUT",
		headers: { "Content-Type": CONTENT_TYPE },
		body: "x".repeat(bytes),
	});
}

async function errorCode(response: Response): Promise<string> {
	const body = await response.text();
	return /<Code>([^<]+)<\/Code>/.exec(body)?.[1] ?? "no error code";
}

async function answer(exactKey: string, largerKey: string): Promise<string> {
	const exact = await uploadSignedFor(exactKey, SIGNED_SIZE);
	if (exact.status !== 200) {
		throw new Error(
			`an upload of exactly the signed ${SIGNED_SIZE} bytes answered ${exact.status} ${await errorCode(exact)}, so a larger one cannot be judged`,
		);
	}
	const larger = await uploadSignedFor(largerKey, SIGNED_SIZE + 1);
	if (larger.status === 200) {
		return `size-probe: ACCEPTED an upload 1 byte larger than signed (200); the API must compare the stored size itself.`;
	}
	const code = await errorCode(larger);
	if (larger.status === 413 || SIZE_REFUSALS.has(code)) {
		return `size-probe: REFUSED an upload 1 byte larger than signed (${larger.status} ${code}).`;
	}
	throw new Error(
		`an upload 1 byte larger than signed answered ${larger.status} ${code}, which is no answer about its size; run the probe again`,
	);
}

async function undeleted(keys: string[]): Promise<string[]> {
	const results = await Promise.allSettled(
		keys.map((key) =>
			client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key })),
		),
	);
	return keys.filter((_, i) => results[i]?.status === "rejected");
}

async function main(): Promise<void> {
	const outcome = await answer(
		`size-probe/${randomUUID()}`,
		`size-probe/${randomUUID()}`,
	).then(
		(line) => ({ line }),
		(error: unknown) => ({ error }),
	);
	const left = await undeleted(attempted);
	const cleanup =
		left.length > 0 ? `; could not delete ${left.join(", ")}` : "";
	if ("error" in outcome) {
		const message =
			outcome.error instanceof Error
				? outcome.error.message
				: String(outcome.error);
		throw new Error(`${message}${cleanup}`);
	}
	if (cleanup) throw new Error(`${outcome.line}${cleanup}`);
	console.log(outcome.line);
}

main().catch((error: unknown) => {
	console.error(
		`size-probe: ${error instanceof Error ? error.message : String(error)}`,
	);
	process.exit(1);
});
