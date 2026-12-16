import type { Env } from "../../lib/env";

export type StorageEnv = Pick<
	Env,
	| "NODE_ENV"
	| "S3_ENDPOINT"
	| "S3_PUBLIC_ENDPOINT"
	| "S3_BUCKET"
	| "S3_ACCESS_KEY_ID"
	| "S3_SECRET_ACCESS_KEY"
>;

export interface StorageConfig {
	endpoint: string;
	publicEndpoint: string;
	bucket: string;
	accessKeyId: string;
	secretAccessKey: string;
	createMissingBucket: boolean;
}

export class StorageNotConfiguredError extends Error {
	constructor(readonly missing: string[]) {
		super(
			`Object storage is not configured: set ${missing.join(", ")} (see .env.example).`,
		);
		this.name = "StorageNotConfiguredError";
	}
}

const REQUIRED = [
	"S3_ENDPOINT",
	"S3_BUCKET",
	"S3_ACCESS_KEY_ID",
	"S3_SECRET_ACCESS_KEY",
] as const;

export function readStorageConfig(env: StorageEnv): StorageConfig {
	const missing = REQUIRED.filter((name) => !env[name]);
	if (missing.length > 0) throw new StorageNotConfiguredError(missing);
	const endpoint = env.S3_ENDPOINT as string;
	return {
		endpoint,
		publicEndpoint: env.S3_PUBLIC_ENDPOINT ?? endpoint,
		bucket: env.S3_BUCKET as string,
		accessKeyId: env.S3_ACCESS_KEY_ID as string,
		secretAccessKey: env.S3_SECRET_ACCESS_KEY as string,
		createMissingBucket: env.NODE_ENV !== "production",
	};
}
