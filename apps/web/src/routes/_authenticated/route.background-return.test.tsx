import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { json, renderAt, signedIn, stubApi } from "@/test/renderApp";

function setDocumentHidden(hidden: boolean) {
	Object.defineProperty(document, "visibilityState", {
		configurable: true,
		get: () => (hidden ? "hidden" : "visible"),
	});
	document.dispatchEvent(new Event("visibilitychange"));
}

function sessionChecks(fetchMock: ReturnType<typeof stubApi>["fetchMock"]) {
	return fetchMock.mock.calls.filter(([url]) =>
		String(url).includes("/get-session"),
	).length;
}

describe("return from the background", () => {
	afterEach(() => {
		setDocumentHidden(false);
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		onlineManager.setOnline(true);
	});

	test("hides the screen and checks the session after more than 5 minutes away", async () => {
		let now = 1_700_000_000_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		const { fetchMock } = stubApi(signedIn);
		const { router } = renderAt("/projects");
		const heading = await screen.findByText("Obras");
		const before = sessionChecks(fetchMock);

		setDocumentHidden(true);
		now += 5 * 60 * 1000 + 1;
		expect(sessionChecks(fetchMock)).toBe(before);

		let release: (response: Response) => void = () => {};
		const pending = new Promise<Response>((resolve) => {
			release = resolve;
		});
		const original = fetchMock.getMockImplementation();
		fetchMock.mockImplementation(
			(input: RequestInfo | URL, init?: RequestInit) => {
				if (String(input).includes("/get-session")) return pending;
				return original?.(input, init) ?? json({});
			},
		);
		setDocumentHidden(false);

		expect(await screen.findByText("Verificando sua sessão…")).toBeVisible();
		expect(heading).not.toBeVisible();
		expect(sessionChecks(fetchMock)).toBeGreaterThan(before);

		release(new Response(JSON.stringify(signedIn), { status: 200 }));
		await waitFor(() => expect(heading).toBeVisible());
		expect(screen.getByText("Obras")).toBe(heading);
		expect(router.state.location.pathname).toBe("/projects");
	});

	test("hides an open menu with the screen while the session is checked", async () => {
		let now = 1_700_000_000_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		const { fetchMock } = stubApi(signedIn);
		renderAt("/projects");
		await userEvent.click(
			await screen.findByRole("button", { name: "Conta de Ana Ribeiro" }),
		);
		const signOut = await screen.findByRole("menuitem", { name: "Sair" });

		setDocumentHidden(true);
		now += 6 * 60 * 1000;
		const original = fetchMock.getMockImplementation();
		fetchMock.mockImplementation(
			(input: RequestInfo | URL, init?: RequestInit) => {
				if (String(input).includes("/get-session")) {
					return new Promise<Response>(() => {});
				}
				return original?.(input, init) ?? json({});
			},
		);
		setDocumentHidden(false);

		expect(await screen.findByText("Verificando sua sessão…")).toBeVisible();
		expect(signOut).not.toBeVisible();
	});

	test("keeps an open menu when the waiting screen is tapped", async () => {
		let now = 1_700_000_000_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		const { fetchMock } = stubApi(signedIn);
		renderAt("/projects");
		await userEvent.click(
			await screen.findByRole("button", { name: "Conta de Ana Ribeiro" }),
		);
		const signOut = await screen.findByRole("menuitem", { name: "Sair" });

		setDocumentHidden(true);
		now += 6 * 60 * 1000;
		let release: (response: Response) => void = () => {};
		const pending = new Promise<Response>((resolve) => {
			release = resolve;
		});
		const original = fetchMock.getMockImplementation();
		fetchMock.mockImplementation(
			(input: RequestInfo | URL, init?: RequestInit) => {
				if (String(input).includes("/get-session")) return pending;
				return original?.(input, init) ?? json({});
			},
		);
		setDocumentHidden(false);
		await userEvent.click(await screen.findByText("Verificando sua sessão…"));
		release(new Response(JSON.stringify(signedIn), { status: 200 }));

		await waitFor(() => expect(signOut).toBeVisible());
	});

	test("leaves the screen in place when the absence was under 5 minutes", async () => {
		let now = 1_700_000_000_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		const { fetchMock } = stubApi(signedIn);
		renderAt("/projects");
		await screen.findByText("Obras");

		setDocumentHidden(true);
		now += 5 * 60 * 1000 - 1;
		setDocumentHidden(false);
		await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

		expect(screen.getByText("Obras")).toBeVisible();
		expect(
			screen.queryByText("Verificando sua sessão…"),
		).not.toBeInTheDocument();
		expect(sessionChecks(fetchMock)).toBe(1);
	});

	test("shows the connection error, not the login, when the return check has no network", async () => {
		let now = 1_700_000_000_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		stubApi(signedIn);
		const { router } = renderAt("/projects");
		await screen.findByText("Obras");
		setDocumentHidden(true);
		now += 6 * 60 * 1000;
		onlineManager.setOnline(false);
		setDocumentHidden(false);

		expect(await screen.findByText("Sem conexão.")).toBeVisible();
		expect(screen.queryByLabelText("E-mail")).not.toBeInTheDocument();
		expect(router.state.location.pathname).toBe("/projects");
	});

	test("sends a dead session to the login, remembering the screen", async () => {
		let now = 1_700_000_000_000;
		vi.spyOn(Date, "now").mockImplementation(() => now);
		const { fetchMock } = stubApi(signedIn);
		const { router } = renderAt("/projects");
		await screen.findByText("Obras");
		setDocumentHidden(true);
		now += 6 * 60 * 1000;
		fetchMock.mockImplementation((input: RequestInfo | URL) =>
			String(input).includes("/get-session") ? json(null) : json({}),
		);
		setDocumentHidden(false);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/login");
		});
		expect(router.state.location.search).toEqual({ redirect: "/projects" });
	});

	test.each([
		["hidden", true],
		["visible", false],
	])(
		"does not ask the server while the tab stays %s, even an hour later",
		async (_state, hidden) => {
			vi.useFakeTimers({
				shouldAdvanceTime: true,
				toFake: [
					"Date",
					"setTimeout",
					"clearTimeout",
					"setInterval",
					"clearInterval",
				],
			});
			try {
				const { fetchMock } = stubApi(signedIn);
				renderAt("/projects");
				await screen.findByText("Obras");
				await act(() => vi.advanceTimersByTimeAsync(0));
				const before = fetchMock.mock.calls.length;
				if (hidden) setDocumentHidden(true);
				await act(() => vi.advanceTimersByTimeAsync(0));
				await act(() => vi.advanceTimersByTimeAsync(60 * 60 * 1000));

				expect(fetchMock.mock.calls.length).toBe(before);
			} finally {
				vi.useRealTimers();
			}
		},
	);
});
