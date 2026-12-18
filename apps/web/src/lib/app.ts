import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { createRouter, type RouterHistory } from "@tanstack/react-router";
import {
	discardSession,
	forgetFailedSubmission,
	forgetScreenDraft,
	rememberFailedSubmission,
	screenPath,
} from "@/features/auth";
import { AuthRequestError } from "@/features/auth/api";
import { routeTree } from "@/routeTree.gen";
import { ApiError } from "./api";

export function createApp({ history }: { history?: RouterHistory } = {}) {
	// runs after both consts below exist: it fires from a request, never during construction
	function onUnauthorized(error: Error) {
		if (
			!(
				(error instanceof ApiError || error instanceof AuthRequestError) &&
				error.status === 401
			)
		)
			return;
		// a public screen has no session to lose, and redirecting from it would loop
		if (!router.state.matches.some((m) => m.routeId === "/_authenticated"))
			return;
		discardSession(queryClient);
		const { pathname, searchStr } = router.state.location;
		void router.navigate({
			to: "/login",
			search: { redirect: pathname + searchStr },
		});
	}

	function signedInAccountId() {
		return router.state.matches.find((m) => m.routeId === "/_authenticated")
			?.context.session?.user.id;
	}

	function currentScreen() {
		return {
			accountId: signedInAccountId(),
			path: screenPath(router.state.location),
		};
	}
	const sentFrom = new WeakMap<object, ReturnType<typeof currentScreen>>();

	const queryClient = new QueryClient({
		queryCache: new QueryCache({ onError: onUnauthorized }),
		mutationCache: new MutationCache({
			onMutate: (_variables, mutation) => {
				sentFrom.set(mutation, currentScreen());
			},
			onError: (error, variables, _result, mutation) => {
				const origin = sentFrom.get(mutation) ?? currentScreen();
				if (
					error instanceof ApiError &&
					error.status === 401 &&
					origin.path === screenPath(router.state.location)
				) {
					rememberFailedSubmission({
						...origin,
						kind: mutation.options.meta?.sessionDraft,
						variables,
					});
				}
				if (error instanceof Error) onUnauthorized(error);
			},
			onSuccess: (_data, _variables, _result, mutation) => {
				forgetFailedSubmission({
					...(sentFrom.get(mutation) ?? currentScreen()),
					kind: mutation.options.meta?.sessionDraft,
				});
			},
		}),
	});
	const router = createRouter({
		routeTree,
		context: { queryClient },
		defaultPendingMinMs: 0,
		...(history && { history }),
	});
	router.subscribe("onResolved", ({ fromLocation, toLocation }) => {
		const accountId = signedInAccountId();
		if (!fromLocation || !accountId) return;
		const left = screenPath(fromLocation);
		if (left === screenPath(toLocation)) return;
		forgetScreenDraft({ accountId, path: left });
	});

	return { queryClient, router };
}
