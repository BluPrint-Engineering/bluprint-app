import {
	CopyObjectCommand,
	CreateBucketCommand,
	DeleteObjectCommand,
	GetObjectCommand,
	HeadBucketCommand,
	HeadObjectCommand,
	PutObjectCommand,
	S3Client,
	S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
	readStorageConfig,
	type StorageConfig,
	type StorageEnv,
} from "./storage-config";

export const UNDER_LOCK_TIMEOUT_MS = 5_000;
export const UPLOAD_URL_TTL_SECONDS = 5 * 60;
export const READ_URL_WINDOW_SECONDS = 60 * 60;
export const READ_URL_GRACE_SECONDS = 5 * 60;

interface Clients {
	config: StorageConfig;
	server: S3Client;
	signer: S3Client;
}

function newClient(config: StorageConfig, endpoint: string): S3Client {
	return new S3Client({
		endpoint,
		region: "auto",
		forcePathStyle: true,
		credentials: {
			accessKeyId: config.accessKeyId,
			secretAccessKey: config.secretAccessKey,
		},
		// The SDK's default adds a CRC32 checksum to every signed upload URL, which a browser PUT of the bare file cannot satisfy.
		requestChecksumCalculation: "WHEN_REQUIRED",
	});
}

function isMissing(error: unknown): boolean {
	return (
		error instanceof S3ServiceException &&
		(error.$metadata.httpStatusCode === 404 || error.name === "NoSuchKey")
	);
}

function isConflict(error: unknown): boolean {
	return (
		error instanceof S3ServiceException &&
		error.$metadata.httpStatusCode === 409
	);
}

export class ObjectStorage {
	private clients: Promise<Clients> | undefined;

	constructor(private readonly env: StorageEnv) {}

	async createUploadUrl(key: string, contentType: string): Promise<string> {
		const { config, signer } = await this.ready();
		return getSignedUrl(
			signer,
			new PutObjectCommand({
				Bucket: config.bucket,
				Key: key,
				ContentType: contentType,
			}),
			{
				expiresIn: UPLOAD_URL_TTL_SECONDS,
				signableHeaders: new Set(["content-type"]),
			},
		);
	}

	async createReadUrl(key: string, now = new Date()): Promise<string> {
		const { config, signer } = await this.ready();
		const windowMs = READ_URL_WINDOW_SECONDS * 1000;
		return getSignedUrl(
			signer,
			new GetObjectCommand({ Bucket: config.bucket, Key: key }),
			{
				signingDate: new Date(Math.floor(now.getTime() / windowMs) * windowMs),
				expiresIn: READ_URL_WINDOW_SECONDS + READ_URL_GRACE_SECONDS,
			},
		);
	}

	async getSize(key: string): Promise<number | null> {
		const { config, server } = await this.ready();
		try {
			const head = await server.send(
				new HeadObjectCommand({ Bucket: config.bucket, Key: key }),
			);
			return head.ContentLength ?? null;
		} catch (error) {
			if (isMissing(error)) return null;
			throw error;
		}
	}

	async getFirstBytes(key: string, count: number): Promise<Uint8Array | null> {
		const { config, server } = await this.ready();
		try {
			const object = await server.send(
				new GetObjectCommand({
					Bucket: config.bucket,
					Key: key,
					Range: `bytes=0-${count - 1}`,
				}),
			);
			return (await object.Body?.transformToByteArray()) ?? null;
		} catch (error) {
			if (isMissing(error)) return null;
			throw error;
		}
	}

	async get(key: string, signal?: AbortSignal): Promise<Uint8Array | null> {
		const { config, server } = await this.ready();
		try {
			const object = await server.send(
				new GetObjectCommand({ Bucket: config.bucket, Key: key }),
				signal && { abortSignal: signal },
			);
			return (await object.Body?.transformToByteArray()) ?? null;
		} catch (error) {
			if (isMissing(error)) return null;
			throw error;
		}
	}

	async put(
		key: string,
		body: Uint8Array,
		contentType: string,
		signal?: AbortSignal,
	): Promise<void> {
		const { config, server } = await this.ready();
		await server.send(
			new PutObjectCommand({
				Bucket: config.bucket,
				Key: key,
				Body: body,
				ContentType: contentType,
			}),
			signal && { abortSignal: signal },
		);
	}

	async copy(from: string, to: string): Promise<boolean> {
		const { config, server } = await this.ready();
		try {
			await server.send(
				new CopyObjectCommand({
					Bucket: config.bucket,
					Key: to,
					CopySource: encodeURI(`${config.bucket}/${from}`),
				}),
			);
			return true;
		} catch (error) {
			if (isMissing(error)) return false;
			throw error;
		}
	}

	async remove(key: string, signal?: AbortSignal): Promise<void> {
		const { config, server } = await this.ready();
		await server.send(
			new DeleteObjectCommand({ Bucket: config.bucket, Key: key }),
			signal && { abortSignal: signal },
		);
	}

	private ready(): Promise<Clients> {
		const attempt = (this.clients ??= this.connect());
		attempt.catch(() => {
			this.clients = undefined;
		});
		return attempt;
	}

	private async connect(): Promise<Clients> {
		const config = readStorageConfig(this.env);
		const server = newClient(config, config.endpoint);
		const signer =
			config.publicEndpoint === config.endpoint
				? server
				: newClient(config, config.publicEndpoint);
		if (config.createMissingBucket) await ensureBucket(server, config.bucket);
		return { config, server, signer };
	}
}

async function ensureBucket(client: S3Client, bucket: string): Promise<void> {
	try {
		await client.send(new HeadBucketCommand({ Bucket: bucket }));
	} catch (error) {
		if (!isMissing(error)) throw error;
		try {
			await client.send(new CreateBucketCommand({ Bucket: bucket }));
		} catch (createError) {
			if (!isConflict(createError)) throw createError;
		}
	}
}
