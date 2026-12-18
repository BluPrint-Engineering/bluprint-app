import { type ProblemDetails, problemDetailsSchema } from "@bluprint/shared";

export const API_PREFIX = "/api";

// A page's route asks for its reads while its screen code still downloads, so on a slow phone network the answers land seconds before the screen mounts. A screen mounting within this window uses that answer instead of asking again; focus, reconnect and an invalidation still read again.
export const PAGE_OPENING_MS = 30_000;

export function refetchUnlessJustRead(query: {
	state: { dataUpdatedAt: number; isInvalidated: boolean };
}): boolean {
	return (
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
