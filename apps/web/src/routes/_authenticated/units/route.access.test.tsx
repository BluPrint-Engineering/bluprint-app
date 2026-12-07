import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json, renderAt, signedIn } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { openAs, unitsApi } from "@/test/unitsScreen";

describe("units screen", () => {
	afterEach(resetStubsAndToasts);

	describe("who may open it", () => {
		test.each([["a manager", "manager" as const]])(
			"sends %s back to the project list without a screen",
			async (_who, role) => {
				const api = unitsApi();
				const { router } = openAs(role, api.handler);

				await waitFor(() => {
					expect(router.state.location.pathname).toBe("/projects");
				});
				expect(
					screen.queryByRole("heading", { name: "Unidades" }),
				).not.toBeInTheDocument();
			},
		);

		test("sends a caller with no organization back to the project list", async () => {
			const api = unitsApi();
			vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
				const url = new URL(String(input), "http://localhost");
				if (url.pathname === "/api/organization") {
					return json({ code: "ORGANIZATION_NOT_FOUND" }, 404);
				}
				if (url.pathname.endsWith("/get-session")) return json(signedIn);
				return Promise.resolve(api.handler(url, init) ?? json({}));
			});
			const { router } = renderAt("/units");

			await waitFor(() => {
				expect(router.state.location.pathname).toBe("/projects");
			});
		});
	});
});
