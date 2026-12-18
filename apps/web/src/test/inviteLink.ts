import type { InvitationLookup } from "@bluprint/shared";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";
export const TOKEN = "3SwGajwdnY7XM3LqFZwYiAkzDnvrUQnMcCNR2tX3AIU";
export const LINK = `/invite/${TOKEN}`;
export const ID = "8a61a23a-6346-4998-a165-aa16c42fe62a";
export const LOOKUP = "/api/invitations/lookup";
export const SIGN_UP = "/api/invitations/sign-up";
export const EMAIL = "marina.dias@horizonte.test";
export const ORG = "Construtora Horizonte";

export function openInvite({
	viewer = "anonymous",
	hasAccount = false,
	role = "assistant",
	organizationName = ORG,
	projects = [{ name: "Residencial Aurora", role: "manager" }],
}: {
	viewer?: NonNullable<InvitationLookup["viewer"]>;
	hasAccount?: boolean;
	role?: NonNullable<InvitationLookup["invitation"]>["role"];
	organizationName?: string;
	projects?: NonNullable<InvitationLookup["invitation"]>["projects"];
} = {}): InvitationLookup {
	return {
		state: "open",
		invitedBy: "Rafael Souza",
		invitedByImage: null,
		viewer,
		invitation: {
			id: ID,
			email: EMAIL,
			organizationName,
			role,
			projects,
			expiresAt: "2026-12-24T11:30:00.000Z",
			hasAccount,
		},
	};
}

export function closedInvite(
	state: "expired" | "used" | "cancelled",
	invitedBy: string | null = "Rafael Souza",
): InvitationLookup {
	return {
		state,
		invitedBy,
		invitedByImage: null,
		viewer: null,
		invitation: null,
	};
}

export function setup({
	answer = () => json(openInvite()),
	signUp,
	respond,
	authenticated,
}: {
	answer?: () => Promise<Response>;
	signUp?: () => Promise<Response>;
	respond?: () => Promise<Response>;
	authenticated?: boolean;
} = {}) {
	const traffic: { url: string; body: unknown; method: string | undefined }[] =
		[];
	const stub = stubApi(authenticated ? signedIn : null, {
		api: (url, init) => {
			traffic.push({
				url: url.pathname + url.search,
				method: init?.method,
				body: init?.body && JSON.parse(String(init.body)),
			});
			if (url.pathname === LOOKUP) return answer();
			if (url.pathname === SIGN_UP) return signUp?.();
			if (
				url.pathname === `/api/invitations/${ID}/accept` ||
				url.pathname === `/api/invitations/${ID}/decline`
			)
				return respond?.();
		},
	});
	return { ...stub, traffic, ...renderAt(LINK) };
}

export const noContent = () =>
	Promise.resolve(new Response(null, { status: 204 }));
export const networkFailure = () =>
	Promise.reject(new TypeError("Failed to fetch"));

export function holdResponse() {
	let fail: (error: Error) => void = () => undefined;
	const promise = new Promise<Response>((_resolve, reject) => {
		fail = reject;
	});
	return { promise, reject: fail };
}
