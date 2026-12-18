import type { MyInvitation } from "@bluprint/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { InvitationCard } from "./InvitationCard";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function invitation(image: string | null): MyInvitation {
	return {
		id: "0190a000-0000-7000-8000-000000000020",
		organizationName: "Construtora Horizonte",
		invitedBy: "Rafael Souza",
		invitedByImage: image,
		role: "assistant",
		projects: [{ name: "Residencial Aurora", role: "assistant" }],
		expiresAt: "2026-12-22T15:00:00.000Z",
	};
}

function card(image: string | null) {
	return render(
		<ul>
			<InvitationCard
				invitation={invitation(image)}
				busy={false}
				failed={false}
				onAccept={() => {}}
				onDecline={() => {}}
			/>
		</ul>,
	);
}

describe("invitation card photo (#593)", () => {
	test("shows the inviter's photo", () => {
		const { container } = card(PHOTO);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
	});

	test("shows the initials when the inviter has no photo", () => {
		const { container } = card(null);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
