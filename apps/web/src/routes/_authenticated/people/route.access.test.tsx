import type { DefaultRole } from "@bluprint/shared";
import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { GUILHERME, openPeople, personPath } from "@/test/peopleApi";
import { json, organization, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";

describe("who may open Pessoas", () => {
	afterEach(resetStubsAndToasts);

	test.each([
		["a manager", "manager", "/people"],
		["an assistant", "assistant", "/people"],
		["a manager", "manager", personPath(GUILHERME)],
	] as const)(
		"sends %s back to the project list from %s without the screen",
		async (_who, role, path) => {
			const { router, calls } = openPeople(path, { role });

			await waitFor(() => {
				expect(router.state.location.pathname).toBe("/projects");
			});
			expect(
				screen.queryByRole("heading", { name: "Pessoas" }),
			).not.toBeInTheDocument();
			expect(calls).toEqual([]);
		},
	);

	test("sends an admin who lost the role while on the list back to the project list (403)", async () => {
		let role: DefaultRole = "admin";
		const { router, calls } = openPeople("/people", {
			answer: ({ path }) => {
				if (path !== "/api/organization/people") return undefined;
				role = "manager";
				return problem(403, "FORBIDDEN");
			},
			api: (url) =>
				url.pathname === "/api/organization"
					? json({ ...organization, role })
					: undefined,
		});

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/projects");
		});
		await screen.findByRole("heading", { name: "Obras" });
		expect(
			screen.queryByRole("link", { name: "Pessoas" }),
		).not.toBeInTheDocument();
		expect(
			calls.filter(({ path }) => path === "/api/organization/people"),
		).toHaveLength(1);
	});
});
