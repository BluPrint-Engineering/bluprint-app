import {
	ALREADY_IN_ORGANIZATION,
	INVITATION_NOT_OPEN,
	type InvitationLinkState,
} from "@bluprint/shared";
import { ProblemException } from "../../common/problems/problem.exception";
import type { InviteeInvitation } from "./invitation-acceptance.repository";

type Openness = Pick<InviteeInvitation, "status" | "withinExpiry">;

export function linkState({
	status,
	withinExpiry,
}: Openness): InvitationLinkState {
	switch (status) {
		case "pending":
			return withinExpiry ? "open" : "expired";
		case "accepted":
			return "used";
		case "declined":
		case "cancelled":
			return "cancelled";
		default: {
			const unknown: never = status;
			return unknown;
		}
	}
}

export function invitationNotOpen(): ProblemException {
	return new ProblemException({
		status: 409,
		code: INVITATION_NOT_OPEN,
		detail:
			"The invitation is not open: it expired, its link was replaced, or it was accepted, declined or cancelled.",
	});
}

export function requireOpen(row: Openness): void {
	if (linkState(row) !== "open") throw invitationNotOpen();
}

export function alreadyInOrganization(): ProblemException {
	return new ProblemException({
		status: 409,
		code: ALREADY_IN_ORGANIZATION,
		detail: "The account already belongs to an organization.",
	});
}
