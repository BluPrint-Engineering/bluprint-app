import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { TeamRow } from "./TeamRow";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function row(image: string | null) {
	return render(
		<TeamRow
			person={{
				userId: "rafael",
				name: "Rafael Souza",
				image,
				role: "manager",
			}}
			you={false}
			actions={undefined}
		/>,
	);
}

describe("team row photo (#593)", () => {
	test("shows the person's photo beside the name", () => {
		const { container } = row(PHOTO);

		expect(screen.getByText("Rafael Souza")).toBeVisible();
		expect(container.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
		expect(container.querySelector("[data-size=default]")).not.toBeNull();
	});

	test("shows the initials when the person has no photo", () => {
		const { container } = row(null);

		expect(screen.getByText("RS")).toBeInTheDocument();
		expect(container.querySelector("img")).toBeNull();
	});
});
