import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderAt, signedIn, stubApi } from "@/test/renderApp";

describe("/login route", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
		onlineManager.setOnline(true);
	});

	async function signIn() {
		await userEvent.type(
			await screen.findByLabelText("E-mail"),
			"ana@horizonte.test",
		);
		await userEvent.type(
			screen.getByLabelText("Senha"),
			"correct horse battery",
		);
		await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
	}

	test("redirects to the projects list when a session already exists", async () => {
		stubApi(signedIn);

		renderAt("/login");

		await waitFor(() => {
			expect(screen.getByText("Obras")).toBeInTheDocument();
		});
	});

	test("renders the login form when there is no session", async () => {
		stubApi(null);

		renderAt("/login");

		await waitFor(() => {
			expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
		});
	});

	test("renders the login form when the session check fails", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(() => Promise.reject(new Error("offline"))),
		);

		renderAt("/login");

		await waitFor(() => {
			expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
		});
	});

	test("goes back to the screen the visitor was heading to after signing in", async () => {
		stubApi(null);

		const { router } = renderAt("/login?redirect=%2Fprojects%3Fpage%3D2");
		await signIn();

		await waitFor(() => {
			expect(screen.getByText("Obras")).toBeInTheDocument();
		});
		expect(router.state.location.pathname).toBe("/projects");
		expect(router.state.location.search).toEqual({ page: 2 });
	});

	test.each([
		"//evil.test",
		"https://evil.test/phish",
		"/\\evil.test",
		"evil.test",
	])(
		"ignores the external destination %s and lands on the projects list",
		async (destination) => {
			stubApi(null);

			const { router } = renderAt(
				`/login?redirect=${encodeURIComponent(destination)}`,
			);
			await signIn();

			await waitFor(() => {
				expect(screen.getByText("Obras")).toBeInTheDocument();
			});
			expect(router.state.location.pathname).toBe("/projects");
			expect(router.state.location.search).toEqual({});
		},
	);

	test("skips the form for a visitor who already has a session, to the requested screen", async () => {
		stubApi(signedIn);

		const { router } = renderAt("/login?redirect=%2Fprojects%3Fpage%3D2");

		await waitFor(() => {
			expect(screen.getByText("Obras")).toBeInTheDocument();
		});
		expect(router.state.location.search).toEqual({ page: 2 });
	});

	test("lands on the protected screen after signing in from a redirect, not back on the login", async () => {
		stubApi(null);

		const { router } = renderAt("/projects");
		await signIn();

		await waitFor(() => {
			expect(screen.getByText("Obras")).toBeInTheDocument();
		});
		expect(router.state.location.pathname).toBe("/projects");
	});

	test("S1 links to the forgot password screen under the password field", async () => {
		stubApi(null);

		const { router } = renderAt("/login");
		const forgot = await screen.findByRole("link", {
			name: "Esqueci minha senha",
		});

		expect(screen.getByLabelText("Senha").compareDocumentPosition(forgot)).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING,
		);
		expect(screen.queryByText("Senha nova salva")).not.toBeInTheDocument();

		await userEvent.click(forgot);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/forgot-password");
		});
	});

	test("S1 shows that the new password was saved when the reset sends it back", async () => {
		stubApi(null);

		renderAt("/login?reset=done");

		expect(await screen.findByText("Senha nova salva")).toBeInTheDocument();
		expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
	});

	test("shows the form at once when the API is down instead of retrying", async () => {
		const failing = vi.fn(() => Promise.reject(new Error("down")));
		vi.stubGlobal("fetch", failing);

		renderAt("/login");

		expect(await screen.findByLabelText("E-mail")).toBeInTheDocument();
		expect(failing).toHaveBeenCalledTimes(1);
	});

	test("says the device is offline instead of showing a form that cannot work", async () => {
		onlineManager.setOnline(false);
		stubApi(null);

		renderAt("/login");

		expect(await screen.findByText("Sem conexão.")).toBeInTheDocument();
		expect(
			screen.getByText("Continuamos assim que a internet voltar."),
		).toBeInTheDocument();

		act(() => onlineManager.setOnline(true));

		expect(await screen.findByLabelText("E-mail")).toBeInTheDocument();
	});
});
