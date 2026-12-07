import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { api, ground, ninth, pathOf, several } from "@/test/locationPage";
import { nth } from "@/test/nth";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

describe("unit and common area pages", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("shows a unit in mono, with its floor to go back to and where it is", async () => {
		stubApi(signedIn, { api: api(several) });

		const { router } = renderAt(pathOf(nth(ninth.units, 2).id));

		const title = await screen.findByRole("heading", { level: 1, name: "903" });
		expect(title).toHaveClass("font-mono");
		expect(
			screen.getByText("Unidade · Torre A · 9º andar"),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("link", { name: "9º andar" }));
		await waitFor(() => {
			expect(router.state.location.pathname).toBe(pathOf(ninth.id));
		});
	});

	test("shows a common area of the project with its place and the project to go back to", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(nth(several.commonAreas, 0).id));

		expect(
			await screen.findByRole("heading", { level: 1, name: "Guarita" }),
		).toBeInTheDocument();
		expect(screen.getByText("Área comum · da obra")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Casa Moinhos" }),
		).toBeInTheDocument();
	});

	test("names the tower and floor of a common area on a floor", async () => {
		stubApi(signedIn, { api: api(several) });

		renderAt(pathOf(nth(ground.commonAreas, 0).id));

		expect(
			await screen.findByText("Área comum · Torre A · Térreo"),
		).toBeInTheDocument();
	});
});
