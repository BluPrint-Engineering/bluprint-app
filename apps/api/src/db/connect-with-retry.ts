import { setTimeout as sleep } from "node:timers/promises";
import { Pool, PoolClient } from "pg";

export interface ConnectRetry {
	retryDelaysMs: readonly number[];
	log: (line: string) => void;
}

const transientErrorCodes = new Set([
	"ECONNRESET",
	"ECONNREFUSED",
	"ECONNABORTED",
	"ETIMEDOUT",
	"EAI_AGAIN",
	"EPIPE",
	"EHOSTUNREACH",
	"EHOSTDOWN",
	"ENETUNREACH",
	"ENETDOWN",
]);

const transientCodelessMessages = new Set([
	"Connection terminated unexpectedly",
	"Connection terminated due to connection timeout",
	"timeout exceeded when trying to connect",
]);

interface ConnectionFailure {
	message: string;
	code?: unknown;
	errors?: unknown;
}

// Structural, not `instanceof Error`: Node core errors fail instanceof inside Jest's sandbox realm.
function isConnectionFailure(error: unknown): error is ConnectionFailure {
	return (
		typeof error === "object" &&
		error !== null &&
		typeof (error as { message?: unknown }).message === "string"
	);
}

function isTransientConnectionError(
	error: unknown,
): error is ConnectionFailure {
	if (!isConnectionFailure(error)) return false;
	return typeof error.code === "string"
		? transientErrorCodes.has(error.code)
		: transientCodelessMessages.has(error.message);
}

function messageOf(error: ConnectionFailure): string {
	if (error.message || !Array.isArray(error.errors)) return error.message;
	return error.errors
		.map((inner) =>
			isConnectionFailure(inner) ? inner.message : String(inner),
		)
		.join("; ");
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

function describeFailure(
	attempt: number,
	attempts: number,
	elapsedMs: number,
	error: ConnectionFailure,
	nextDelayMs: number | undefined,
): string {
	const code = typeof error.code === "string" ? ` (${error.code})` : "";
	const outcome =
		nextDelayMs === undefined
			? "giving up"
			: `retrying in ${seconds(nextDelayMs)}`;
	return `Database connection attempt ${attempt} of ${attempts} failed after ${seconds(elapsedMs)}${code}: ${messageOf(error)}; ${outcome}`;
}

export async function connectWithRetry(
	pool: Pool,
	{ retryDelaysMs, log }: ConnectRetry,
): Promise<PoolClient> {
	const attempts = retryDelaysMs.length + 1;
	const startedAt = performance.now();
	for (let attempt = 1; ; attempt += 1) {
		try {
			return await pool.connect();
		} catch (error) {
			if (!isTransientConnectionError(error)) throw error;
			const nextDelayMs = retryDelaysMs[attempt - 1];
			log(
				describeFailure(
					attempt,
					attempts,
					performance.now() - startedAt,
					error,
					nextDelayMs,
				),
			);
			if (nextDelayMs === undefined) throw error;
			await sleep(nextDelayMs);
		}
	}
}
