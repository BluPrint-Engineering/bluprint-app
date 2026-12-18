import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ChosenPeople } from "./ChosenPeople";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function chosen(image: string | null) {
	return render(
		<ChosenPeople
			rows={[
				{
					kind: "member",
					userId: "rafael",
					name: "Rafael Souza",
					role: "manager",
					image,
				},
			]}
			fixedRole={false}
			alreadyMember={new Set()}
			disabled={false}
			onRole={() => {}}
			onRemove={() => {}}
		/>,
	);
}

describe("chosen people photo (#593)", () => {
	test("shows the chosen person's photo", () => {
		const { container } = chosen(PHOTO);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
	});

	test("shows the initials when the chosen person has no photo", () => {
		const { container } = chosen(null);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
