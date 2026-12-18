import { type ProblemDetails, problemDetailsSchema } from "@bluprint/shared";

export const API_PREFIX = "/api";

export const PAGE_OPENING_MS = 30_000;

const openingReads = new Map<string, AbortSignal>();

export function markOpeningRead(queryHash: string, left: AbortSignal): void {
	if (left.aborted) return;
	openingReads.set(queryHash, left);
	left.addEventListener(
		"abort",
		() => {
			if (openingReads.get(queryHash) === left) openingReads.delete(queryHash);
		},
		{ once: true },
	);
}

export function refetchUnlessJustRead(query: {
	queryHash: string;
	state: { dataUpdatedAt: number; isInvalidated: boolean };
}): boolean {
	return (
		!openingReads.has(query.queryHash) ||
		query.state.isInvalidated ||
		Date.now() - query.state.dataUpdatedAt >= PAGE_OPENING_MS
	);
}

/** `problem` is undefined when something in front of the API (a proxy, a gateway) answered instead. */
export class ApiError extends Error {
	constructor(
		readonly status: number,
		readonly problem: ProblemDetails | undefined,
	) {
		super(
			problem?.detail ??
				problem?.title ??
				`Request failed with status ${status}`,
		);
	}
}

async function request(path: string, init?: RequestInit): Promise<Response> {
	const res = await fetch(`${API_PREFIX}${path}`, init);

	if (!res.ok) {
		const body: unknown = await res.json().catch(() => undefined);
		throw new ApiError(res.status, problemDetailsSchema.safeParse(body).data);
	}

	return res;
}

export async function apiFetch<T>(
	path: string,
	schema: { parse: (data: unknown) => T },
	init?: RequestInit,
): Promise<T> {
	const res = await request(path, init);
	return schema.parse(await res.json());
}

export async function apiSend(path: string, init: RequestInit): Promise<void> {
	await request(path, init);
}
