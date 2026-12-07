import { PROJECT_NOT_FOUND } from "@bluprint/shared";
import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test } from "vitest";
import { nth } from "@/test/nth";
import {
	casaMoinhos,
	OBRA,
	OBRA_PATH,
	projectApi,
	resetGlobalsAndConnection,
} from "@/test/projectHome";
import { project } from "@/test/projectsApi";
import {
	type ApiHandler,
	json,
	renderAt,
	signedIn,
	stubApi,
} from "@/test/renderApp";
import { combine } from "@/test/structureApi/combine";

function notFoundApi(): ApiHandler {
	return (url) =>
		url.pathname.startsWith("/api/projects/")
			? json(
					{
						type: "about:blank",
						title: "Not Found",
						status: 404,
						code: PROJECT_NOT_FOUND,
					},
					404,
				)
			: undefined;
}

function requestedProjectIds(
	fetchMock: ReturnType<typeof stubApi>["fetchMock"],
) {
	return fetchMock.mock.calls
		.map(([input]) => new URL(String(input), "http://localhost").pathname)
		.filter((path) => /^\/api\/projects\/[^/]+$/.test(path));
}

const placeholderTowerCards = () =>
	within(
		screen.getByRole("status", { name: "Carregando estrutura" }),
	).getAllByRole("listitem", { hidden: true });

describe("project home", () => {
	afterEach(resetGlobalsAndConnection);

	test("keeps the project's header while the structure loads (E4)", async () => {
		stubApi(signedIn, {
			api: combine(
				(url) =>
					url.pathname === `/api/projects/${OBRA.id}/structure`
						? new Promise(() => {})
						: undefined,
				projectApi(OBRA),
			),
		});

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", { level: 1, name: OBRA.name }),
		).toBeInTheDocument();
		expect(placeholderTowerCards()).toHaveLength(3);
	});

	test("explains a failed structure load under the project's header, and retries on demand", async () => {
		let failing = true;
		const serve = projectApi(OBRA, casaMoinhos());
		stubApi(signedIn, {
			api: (url) =>
				failing && url.pathname.endsWith("/structure")
					? json({}, 500)
					: serve(url),
		});

		renderAt(OBRA_PATH);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Não foi possível carregar a obra");
		expect(
			screen.getByRole("heading", { level: 1, name: OBRA.name }),
		).toBeInTheDocument();

		failing = false;
		await userEvent.click(
			within(alert).getByRole("button", { name: "Tentar de novo" }),
		);

		expect(
			await screen.findByRole("heading", { level: 2, name: "Torres" }),
		).toBeInTheDocument();
	});

	test("links back to the project list from the header", async () => {
		stubApi(signedIn, { api: projectApi(OBRA) });

		const { router } = renderAt(OBRA_PATH);
		await screen.findByRole("heading", { level: 1, name: OBRA.name });

		await userEvent.click(screen.getByRole("link", { name: "Obras" }));

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/projects");
		});
	});

	test("lists the opened project first when the visitor goes back before it finished loading", async () => {
		const first = project(1);
		const opened = project(2);
		let used = false;
		let release: () => void = () => {};
		const detailHeld = new Promise<void>((resolve) => {
			release = resolve;
		});
		stubApi(signedIn, {
			api: (url) => {
				if (url.pathname === "/api/projects") {
					const items = used ? [opened, first] : [first, opened];
					return json({ items, total: 2, counts: { active: 2, delivered: 0 } });
				}
				if (url.pathname === `/api/projects/${opened.id}`) {
					return detailHeld.then(() => {
						used = true;
						return new Response(JSON.stringify(opened), { status: 200 });
					});
				}
				return undefined;
			},
		});

		renderAt("/projects");
		const cards = async () =>
			within(await screen.findByRole("list", { name: "Obras" })).getAllByRole(
				"listitem",
			);
		await waitFor(async () => {
			expect(await cards()).toHaveLength(2);
		});
		await userEvent.click(within(nth(await cards(), 1)).getByRole("link"));
		await userEvent.click(await screen.findByRole("link", { name: "Obras" }));
		await waitFor(async () => {
			expect(nth(await cards(), 0)).toHaveTextContent(first.name);
		});

		release();

		await waitFor(async () => {
			expect(nth(await cards(), 0)).toHaveTextContent(opened.name);
		});
	});

	test("keeps the header's frame while the project loads (P3)", async () => {
		stubApi(signedIn, {
			api: (url) =>
				url.pathname === `/api/projects/${OBRA.id}`
					? new Promise(() => {})
					: undefined,
		});

		renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("status", { name: "Carregando obra" }),
		).toBeInTheDocument();
		expect(placeholderTowerCards()).toHaveLength(3);
		expect(screen.getByRole("link", { name: "Obras" })).toBeInTheDocument();
		expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
	});

	test("explains a failed load with the back link only, and retries on demand (P4a)", async () => {
		let failing = true;
		const serve = projectApi(OBRA);
		stubApi(signedIn, {
			api: (url) => (failing ? json({}, 500) : serve(url)),
		});

		renderAt(OBRA_PATH);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Não foi possível carregar a obra");
		expect(alert).toHaveTextContent("Confira sua conexão e tente de novo.");
		expect(screen.getByRole("link", { name: "Obras" })).toBeInTheDocument();
		expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
		expect(screen.queryByText("Em andamento")).not.toBeInTheDocument();

		failing = false;
		await userEvent.click(
			within(alert).getByRole("button", { name: "Tentar de novo" }),
		);

		expect(
			await screen.findByRole("heading", { level: 1, name: OBRA.name }),
		).toBeInTheDocument();
	});

	test("waits for the connection when the signal drops, then loads on its own (P4b)", async () => {
		const serve = projectApi(OBRA);
		let dropSignal: () => void = () => {};
		let firstRequest = true;
		stubApi(signedIn, {
			api: (url) => {
				if (url.pathname !== `/api/projects/${OBRA.id}`) return undefined;
				if (!firstRequest) return serve(url);
				firstRequest = false;
				return new Promise<Response>((_, reject) => {
					dropSignal = () => reject(new TypeError("Failed to fetch"));
				});
			},
		});

		renderAt(OBRA_PATH);
		await screen.findByRole("status", { name: "Carregando obra" });

		act(() => {
			onlineManager.setOnline(false);
			dropSignal();
		});

		expect(await screen.findByText("Sem conexão.")).toBeInTheDocument();
		expect(
			screen.getByText("Continuamos assim que a internet voltar."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Tentar de novo" }),
		).not.toBeInTheDocument();

		act(() => onlineManager.setOnline(true));

		expect(
			await screen.findByRole("heading", { level: 1, name: OBRA.name }),
		).toBeInTheDocument();
	});

	test("shows Obra não encontrada on the API's 404, asking once (X2)", async () => {
		const { fetchMock } = stubApi(signedIn, { api: notFoundApi() });

		const { router } = renderAt(OBRA_PATH);

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Obra não encontrada",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText("Ela não existe ou você não tem acesso a ela."),
		).toBeInTheDocument();
		expect(requestedProjectIds(fetchMock)).toHaveLength(1);

		await userEvent.click(
			screen.getByRole("link", { name: "Voltar para obras" }),
		);
		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/projects");
		});
	});

	test("shows Obra não encontrada for an id that is not a UUID, without calling the API (X2)", async () => {
		const { fetchMock } = stubApi(signedIn);

		renderAt("/projects/not-a-uuid");

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Obra não encontrada",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Voltar para obras" }),
		).toBeInTheDocument();
		expect(requestedProjectIds(fetchMock)).toEqual([]);
	});

	test("sends a signed-out visitor to the login, not to the not-found page", async () => {
		stubApi(null);

		const { router } = renderAt(OBRA_PATH);

		await waitFor(() => {
			expect(router.state.location.pathname).toBe("/login");
		});
		expect(router.state.location.search).toEqual({ redirect: OBRA_PATH });
	});
});
