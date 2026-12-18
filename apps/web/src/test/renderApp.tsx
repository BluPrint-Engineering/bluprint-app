import type { Organization } from "@bluprint/shared";
import { QueryClientProvider } from "@tanstack/react-query";
import {
	createMemoryHistory,
	type RouterHistory,
	RouterProvider,
} from "@tanstack/react-router";
import { act, render } from "@testing-library/react";
import { vi } from "vitest";
import { createApp } from "@/lib/app";

const USER = {
	id: "u1",
	name: "Ana Ribeiro",
	email: "ana@horizonte.test",
	image: null as string | null,
};
const SESSION = { session: { id: "s1" }, user: USER };

type Session = typeof SESSION | null;

const TEAM_PATH = /^\/api\/projects\/[^/]+\/team$/;
const INVITATIONS_PATH = /^\/api\/projects\/[^/]+\/invitations$/;

export const organization: Organization = {
	id: "0199a1f4-3c2e-7d5a-9b1e-2f4c6a8e0d13",
	name: "Construtora Horizonte",
	role: "manager",
};

export function json(body: unknown, status = 200): Promise<Response> {
	return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

export function problem(status: number, code: string, extra: object = {}) {
	return json(
		{ type: "about:blank", title: "Conflict", status, code, ...extra },
		status,
	);
}

export type ApiHandler = (
	url: URL,
	init?: RequestInit,
) => Promise<Response> | Response | undefined;

export function stubApi(
	initial: Session,
	options: {
		organization?: Organization;
		signOut?: () => Promise<Response>;
		api?: ApiHandler;
	} = {},
) {
	let session = initial;
	const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
		const url = new URL(String(input), "http://localhost");
		if (url.pathname.endsWith("/get-session")) return json(session);
		if (url.pathname.endsWith("/sign-in/email")) {
			session = SESSION;
			return json({ token: "t", user: USER });
		}
		if (url.pathname.endsWith("/sign-out")) {
			if (options.signOut) return options.signOut();
			session = null;
			return json({ success: true });
		}
		const answered = options.api?.(url, init);
		if (answered) return Promise.resolve(answered);
		if (url.pathname === "/api/organization") {
			return json(options.organization ?? organization);
		}
		if (url.pathname === "/api/projects")
			return json({
				items: [],
				total: 0,
				counts: { active: 0, delivered: 0 },
			});
		if (url.pathname === "/api/me/new-projects") return json({ projects: [] });
		if (TEAM_PATH.test(url.pathname) && (init?.method ?? "GET") === "GET") {
			return json({ members: [], admins: [] });
		}
		if (
			INVITATIONS_PATH.test(url.pathname) &&
			(init?.method ?? "GET") === "GET"
		) {
			return json({ invitations: [] });
		}
		return json({});
	});
	vi.stubGlobal("fetch", fetchMock);
	return {
		fetchMock,
		setSession(next: Session) {
			session = next;
		},
	};
}

export const signedIn = SESSION;

export function renderAt(path: string, { browserHistory = false } = {}) {
	if (browserHistory) window.history.replaceState(null, "", path);
	const { router, queryClient } = createApp(
		browserHistory
			? {}
			: { history: createMemoryHistory({ initialEntries: [path] }) },
	);
	queryClient.setDefaultOptions({ queries: { retryDelay: 0 } });
	render(
		<QueryClientProvider client={queryClient}>
			<RouterProvider router={router} />
		</QueryClientProvider>,
	);
	return { router, queryClient };
}

function browserIndex(): number | undefined {
	return window.history.state?.__TSR_index;
}

function popStateTo(reached: (index: number) => boolean) {
	return new Promise<void>((resolve) => {
		function onPopState() {
			const index = browserIndex();
			if (index === undefined || !reached(index)) return;
			window.removeEventListener("popstate", onPopState);
			resolve();
		}
		window.addEventListener("popstate", onPopState);
	});
}

export async function pressBrowserBack(router: { history: RouterHistory }) {
	const shown = router.history.location.state.__TSR_index;
	await act(async () => {
		if (browserIndex() !== shown) await popStateTo((index) => index === shown);
		const left = popStateTo((index) => index < shown);
		router.history.back();
		await left;
	});
}
