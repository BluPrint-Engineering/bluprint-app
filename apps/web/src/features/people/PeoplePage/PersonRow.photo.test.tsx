import type { PersonListItem } from "@bluprint/shared";
import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { PersonRow } from "./PersonRow";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";
const PROJECT = "0190a000-0000-7000-8000-000000000010";

function person(image: string | null): PersonListItem {
	return {
		userId: "rafael",
		name: "Rafael Souza",
		image,
		email: "rafael@horizonte.test",
		role: "manager",
		projects: [{ projectId: PROJECT, name: "Residencial Aurora" }],
	};
}

function row(image: string | null) {
	return render(
		<ul>
			<PersonRow person={person(image)} viewer desktop={false} />
		</ul>,
	);
}

describe("people row photo (#593)", () => {
	test("shows the person's photo beside the name", () => {
		const { container } = row(PHOTO);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
	});

	test("shows the initials when the person has no photo", () => {
		const { container } = row(null);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
