import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { PeopleResults } from "./PeopleResults";
import type { PersonOption } from "./usePeopleSearch";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function option(image: string | null): PersonOption {
	return {
		userId: "rafael",
		name: "Rafael Souza",
		image,
		role: "manager",
		off: undefined,
	};
}

function results(image: string | null) {
	return render(
		<PeopleResults
			listId="results"
			list={{ kind: "found", options: [option(image)] }}
			activeId={undefined}
			inviteId="invite"
			optionId={(person) => person.userId}
			fixedRole={false}
			onPick={() => {}}
			onInvite={() => {}}
		/>,
	);
}

describe("add-people results photo (#593)", () => {
	test("shows the searched person's photo", () => {
		const { container } = results(PHOTO);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
		expect(container.querySelector("[data-size=sm]")).not.toBeNull();
	});

	test("shows the initials when the searched person has no photo", () => {
		const { container } = results(null);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
