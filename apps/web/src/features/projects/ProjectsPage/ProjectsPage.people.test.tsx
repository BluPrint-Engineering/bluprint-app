import type { OrganizationUnits } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { openPeople, user } from "@/test/peopleApi";
import { projectsApi } from "@/test/projectsApi";
import { type ApiHandler, json } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

const projects = projectsApi(3);
const units: OrganizationUnits = {
	contracted: 400,
	reserved: 100,
	free: 300,
	reclaimable: 100,
};

const titleApi: ApiHandler = (url, init) =>
	url.pathname === "/api/organization/units"
		? json(units)
		: projects(url, init);

function openProjects(
	role: "admin" | "manager",
	viewport: "phone" | "desktop",
) {
	return openPeople("/projects", { role, viewport, api: titleApi });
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
		const freeUnits = await screen.findByRole("link", {
			name: "300 unidades livres",
		});
		const newProject = screen.getByRole("link", { name: "Nova obra" });
		const follows = (first: Node, second: Node) =>
			Boolean(
				first.compareDocumentPosition(second) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			);
		expect(titleRow()).toContainElement(freeUnits);
		expect(titleRow()).toContainElement(newProject);
		expect(follows(people, freeUnits)).toBe(true);
		expect(follows(freeUnits, newProject)).toBe(true);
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
