import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import type { OpenInvite } from "../api";
import { InviteBand } from "./InviteBand";

const PHOTO =
	"https://files.example/profile-photos/rafael.jpg?X-Amz-Signature=signed";

function invite(patch: Partial<OpenInvite>): OpenInvite {
	return {
		kind: "open",
		invitedBy: "Rafael Souza",
		invitedByImage: PHOTO,
		viewer: "anonymous",
		invitation: {
			id: "0190a000-0000-7000-8000-000000000020",
			email: "marina.dias@horizonte.test",
			organizationName: "Construtora Horizonte",
			role: "assistant",
			projects: [{ name: "Residencial Aurora", role: "assistant" }],
			expiresAt: "2026-12-24T11:30:00.000Z",
			hasAccount: false,
		},
		...patch,
	};
}

describe("invite band photo (#593)", () => {
	test("shows the signed inviter photo without a session", () => {
		const { container } = render(<InviteBand {...invite({})} />);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
		expect(container.querySelector("[data-size=lg]")).not.toBeNull();
	});

	test("shows the initials when the inviter has no photo", () => {
		const { container } = render(
			<InviteBand {...invite({ invitedByImage: null })} />,
		);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});

	test("keeps the building mark when the inviter name is missing", () => {
		const { container } = render(
			<InviteBand {...invite({ invitedBy: null, invitedByImage: PHOTO })} />,
		);

		expect(container.querySelector("img")).toBeNull();
		expect(container.querySelector("[data-testid=deleted-account]")).toBeNull();
		expect(container.querySelector("svg")).not.toBeNull();
	});
});
