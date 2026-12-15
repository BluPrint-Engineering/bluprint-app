import { SESSION_CACHE_SECONDS } from "@bluprint/shared";
import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { TUTORIAL_QUERY_KEY } from "@/features/structure/api/tutorial";
import { authClient } from "@/lib/auth";

/** `null` only for a definite "no session"; anything else throws, so a 500 or a dropped connection never reads as signed out (ADR 0038). */
export const sessionQueryOptions = queryOptions({
	queryKey: ["session"],
	queryFn: async () => {
		// Better Auth's client resolves to `{ data, error }` on an HTTP error instead of throwing
		const { data, error } = await authClient.getSession();
		if (error) throw new Error(error.message ?? "Session check failed");
		return data;
	},
	// a revoked session can go unnoticed for this long: the API trusts the cookie cache until it expires (ADR 0077)
	staleTime: SESSION_CACHE_SECONDS * 1000,
	// queryClient.query() retries 0 times unless told otherwise, which would fail on the first flicker of signal
	retry: 3,
});

export function discardSession(queryClient: QueryClient) {
	queryClient.removeQueries({ queryKey: sessionQueryOptions.queryKey });
	queryClient.removeQueries({ queryKey: TUTORIAL_QUERY_KEY });
}

/** Unlike the guard's read, an unverifiable session counts as none, so the form shows at once. */
export function peekSession(queryClient: QueryClient) {
	return queryClient
		.query({ ...sessionQueryOptions, retry: false })
		.catch(() => null);
}

/** Throws when the server could not end the session, so no one is told they left while still signed in. */
export async function signOut() {
	const { error } = await authClient.signOut();
	if (error) throw new Error(error.message ?? "Sign-out failed");
}
