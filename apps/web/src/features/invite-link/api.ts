import {
	type InvitationLookupRequest,
	type InvitationSignUp,
	invitationLookupSchema,
} from "@bluprint/shared";
import { ApiError, apiFetch, apiSend } from "@/lib/api";

type InviteAnswer = "accept" | "decline";

function privatePost(): RequestInit {
	return { method: "POST", referrerPolicy: "no-referrer" };
}

function postJson(
	body: InvitationLookupRequest | InvitationSignUp,
): RequestInit {
	return {
		...privatePost(),
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	};
}

export async function lookupInvitation(token: string, signal: AbortSignal) {
	const lookup = await apiFetch("/invitations/lookup", invitationLookupSchema, {
		...postJson({ token }),
		signal,
	});
	if (lookup.state !== "open") {
		return { kind: lookup.state, invitedBy: lookup.invitedBy } as const;
	}
	if (!lookup.invitation || !lookup.viewer) {
		throw new Error("Open invitation lookup is incomplete");
	}
	return {
		kind: "open",
		invitedBy: lookup.invitedBy,
		invitedByImage: lookup.invitedByImage,
		invitation: lookup.invitation,
		viewer: lookup.viewer,
	} as const;
}

export function signUpWithInvitation(input: InvitationSignUp) {
	return apiSend("/invitations/sign-up", postJson(input));
}

export function respondToInvitation(id: string, answer: InviteAnswer) {
	return apiSend(`/invitations/${id}/${answer}`, privatePost());
}

export function invitationProblem(error: unknown, status: number) {
	return error instanceof ApiError && error.status === status
		? error.problem?.code
		: undefined;
}

export type InviteLookup = Awaited<ReturnType<typeof lookupInvitation>>;
export type OpenInvite = Extract<InviteLookup, { kind: "open" }>;
