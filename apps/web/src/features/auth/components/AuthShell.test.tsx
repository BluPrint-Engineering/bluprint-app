import {
	createMemoryHistory,
	createRootRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { LoginPage } from "../LoginPage/LoginPage";
import { AuthShell } from "./AuthShell";

function cardClassNames(container: HTMLElement) {
	const card = container.querySelector("[data-slot=card]");
	if (!(card instanceof HTMLElement)) {
		throw new Error("auth card missing");
	}
	return card.className.split(/\s+/);
}

describe("auth card focus ring", () => {
	test("lets the login focus ring leave the card below 900px, issue 400", async () => {
		const rootRoute = createRootRoute({
			component: () => (
				<AuthShell>
					<LoginPage onSuccess={() => {}} />
				</AuthShell>
			),
		});
		const router = createRouter({
			routeTree: rootRoute,
			history: createMemoryHistory({ initialEntries: ["/login"] }),
		});
		const login = render(<RouterProvider router={router} />);
		await screen.findByLabelText("E-mail");
		const classes = cardClassNames(login.container);

		expect(classes).toContain("overflow-visible");
		expect(classes).toContain("min-[900px]:overflow-hidden");
		expect(classes).not.toContain("overflow-hidden");
	});
});

describe("AuthShell theme assets", () => {
	test("warms the other theme's art when the screen mounts", () => {
		const loaded: string[] = [];
		vi.stubGlobal(
			"Image",
			class {
				set src(url: string) {
					loaded.push(url);
				}
				decode() {
					return Promise.resolve();
				}
			},
		);
		vi.stubGlobal("CSS", { supports: () => true });
		localStorage.removeItem("bp-theme");
		render(<AuthShell>conteúdo</AuthShell>);
		vi.unstubAllGlobals();
		expect(loaded).toContain("/brand/login-art-dark.avif");
	});
});
