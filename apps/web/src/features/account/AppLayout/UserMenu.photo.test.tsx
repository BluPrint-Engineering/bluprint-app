import { screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

const PHOTO = "/api/profile-photos/0190a000-0000-7000-8000-0000000000aa";

function accountButton() {
	return screen.findByRole("button", {
		name: `Conta de ${signedIn.user.name}`,
	});
}

describe("account menu photo (#593)", () => {
	test("shows the session photo in the account button", async () => {
		stubApi({
			...signedIn,
			user: { ...signedIn.user, image: PHOTO },
		});
		renderAt("/projects");

		const button = await accountButton();

		expect(button.querySelector("img")).toHaveAttribute("src", PHOTO);
		expect(button.querySelector("img")).toHaveAttribute("loading", "lazy");
	});

	test("shows the initials when the session has no photo", async () => {
		stubApi(signedIn);
		renderAt("/projects");

		const button = await accountButton();

		expect(button).toHaveTextContent("AR");
		expect(button.querySelector("img")).toBeNull();
	});
});
