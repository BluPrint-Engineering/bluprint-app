import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { openPeople, user } from "@/test/peopleApi";
import { projectsApi } from "@/test/projectsApi";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const projects = projectsApi(3);

function openProjects(
	role: "admin" | "manager",
	viewport: "phone" | "desktop",
) {
	return openPeople("/projects", { role, viewport, api: projects });
}

const titleRow = () =>
	screen.getByRole("heading", { level: 1, name: "Obras" }).parentElement;

describe("Pessoas entry on the project list (O1)", () => {
	afterEach(resetStubsAndToasts);

	test.each(["desktop", "phone"] as const)(
		"puts Pessoas in the title row for an admin on the %s",
		async (viewport) => {
			openProjects("admin", viewport);

			const people = await screen.findByRole("link", { name: "Pessoas" });
			expect(people).toHaveAttribute("href", "/people");
			expect(titleRow()).toContainElement(people);
		},
	);

	test("puts Pessoas before the free units and Nova obra on the desktop", async () => {
		openProjects("admin", "desktop");

		const people = await screen.findByRole("link", { name: "Pessoas" });
		const newProject = screen.getByRole("link", { name: "Nova obra" });
		expect(titleRow()).toContainElement(newProject);
		expect(
			people.compareDocumentPosition(newProject) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	test("opens Pessoas from the button", async () => {
		const { router } = openProjects("admin", "phone");

		await user.click(await screen.findByRole("link", { name: "Pessoas" }));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/people");
		});
		expect(
			await screen.findByRole("region", { name: "Na construtora" }),
		).toBeVisible();
	});

	test.each(["desktop", "phone"] as const)(
		"shows no Pessoas to a manager on the %s",
		async (viewport) => {
			openProjects("manager", viewport);

			await screen.findByText("Obra 1");
			expect(
				screen.queryByRole("link", { name: "Pessoas" }),
			).not.toBeInTheDocument();
		},
	);
});
