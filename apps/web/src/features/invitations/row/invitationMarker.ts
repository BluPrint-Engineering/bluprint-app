import type { Invitation } from "@bluprint/shared";

const DAY_MS = 24 * 60 * 60 * 1000;

export type InvitationMarker =
	| { kind: "not-sent" }
	| { kind: "expired" }
	| { kind: "expires"; days: number };

export function invitationMarkerOf(
	invitation: Pick<Invitation, "expiresAt" | "sent">,
	now: number,
): InvitationMarker {
	if (!invitation.sent) return { kind: "not-sent" };
	const left = Date.parse(invitation.expiresAt) - now;
	if (left <= 0) return { kind: "expired" };
	return { kind: "expires", days: Math.ceil(left / DAY_MS) };
}
