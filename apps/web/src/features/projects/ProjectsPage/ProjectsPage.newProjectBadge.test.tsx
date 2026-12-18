import type { NewProject } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { project, stubProjects } from "@/test/projectsApi";
import { type ApiHandler, json, problem, renderAt } from "@/test/renderApp";
import { setViewport } from "@/test/viewport";

const AURORA = "0190a000-0000-7000-8000-0000000000aa";
const LONG_NAME = "Residencial Parque das Acácias do Litoral Norte e Serra";

function obra(n: number, isNew: boolean, name?: string) {
	return {
		...project(n, "assistant", "active", isNew),
		...(name ? { name } : {}),
	};
}

function listOf(
	items: ReturnType<typeof project>[],
	notice: Omit<NewProject, "addedByImage">[],
) {
	const handler: ApiHandler = (url, init) => {
		if (url.pathname === "/api/me/new-projects/dismiss") {
			return new Response(null, {
				status: init?.method === "POST" ? 204 : 404,
			});
		}
		if (url.pathname === "/api/me/new-projects")
			return json({
				projects: notice.map(
					(each): NewProject => ({ ...each, addedByImage: null }),
				),
			});
		if (url.pathname === "/api/projects") {
			return json({
				items,
				total: items.length,
				counts: { active: items.length, delivered: 0 },
			});
		}
		return undefined;
	};
	return handler;
}

function cardOf(name: string) {
	return screen.getByRole("link", { name: new RegExp(name) });
}

function findNotice(name: RegExp | string = /adicionou você/) {
	return screen.findByText(name).then((text) => {
		const notice = text.closest("[role='status']");
		if (!(notice instanceof HTMLElement))
			throw new Error("notice text is outside the status");
		return notice;
	});
}

let matchMedia: typeof window.matchMedia | undefined;

function withReducedMotion(reduce: boolean) {
	matchMedia ??= window.matchMedia.bind(window);
	const original = matchMedia;
	window.matchMedia = (query: string) => {
		const media = original(query);
		if (query.includes("prefers-reduced-motion")) {
			return { ...media, matches: reduce };
		}
		return media;
	};
}

describe("new project badge", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		if (matchMedia) window.matchMedia = matchMedia;
		setViewport("desktop");
	});

	test("new project badge sits under Em andamento and leaves the footer free (A15)", async () => {
		setViewport("phone");
		const fresh = obra(1, true, "Residencial Aurora");
		const known = obra(2, false, "Casa do Lago");
		stubProjects(listOf([fresh, known], []));

		renderAt("/projects");

		const card = await screen.findByRole("link", {
			name: /Residencial Aurora/,
		});
		const status = within(card).getByText("Em andamento");
		const badge = within(card).getByText("Nova");
		expect(status.compareDocumentPosition(badge)).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING,
		);
		expect(status.parentElement?.parentElement).toBe(
			badge.parentElement?.parentElement,
		);
		expect(
			within(card)
				.getByText(/Atividade/)
				.contains(badge),
		).toBe(false);
		expect(within(cardOf("Casa do Lago")).queryByText("Nova")).toBeNull();
		expect(screen.queryByRole("status")).toBeNull();
	});

	test("new project badge stays clear of a long name (A15b)", async () => {
		setViewport("phone");
		stubProjects(
			listOf(
				[
					obra(1, true, LONG_NAME),
					obra(2, true, "Parque Aurora"),
					obra(3, true, "Loteamento Serra"),
				],
				[],
			),
		);

		renderAt("/projects");

		const heading = await screen.findByRole("heading", { name: LONG_NAME });
		expect(heading.className).toContain("line-clamp-2");
		expect(heading.className).toContain("break-words");
		const card = heading.closest("a");
		expect(card).not.toBeNull();
		const badge = within(card as HTMLElement).getByText("Nova");
		expect(heading.contains(badge)).toBe(false);
		expect(heading.parentElement?.parentElement).toContainElement(badge);
		expect(screen.getAllByText("Nova")).toHaveLength(3);
	});

	test("new project notice names who added the one project (A15c)", async () => {
		stubProjects(
			listOf(
				[obra(1, true, "Residencial Aurora")],
				[
					{
						id: AURORA,
						name: "Residencial Aurora",
						addedBy: "Rafael Souza",
					},
				],
			),
		);

		renderAt("/projects");

		const notice = await findNotice();
		expect(notice).toHaveTextContent(
			"Rafael Souza adicionou você à Residencial Aurora",
		);
		expect(within(notice).getByText("RS")).toBeInTheDocument();
		const search = screen.getByRole("textbox", {
			name: "Buscar obra pelo nome",
		});
		expect(notice.compareDocumentPosition(search)).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING,
		);
	});

	test("new project notice counts three projects and names who added them (A15c)", async () => {
		stubProjects(
			listOf(
				[obra(1, true), obra(2, true), obra(3, true)],
				[
					{ id: project(1).id, name: "Obra 1", addedBy: "Rafael Souza" },
					{ id: project(2).id, name: "Obra 2", addedBy: "Rafael Souza" },
					{ id: project(3).id, name: "Obra 3", addedBy: "Marina Costa" },
				],
			),
		);

		renderAt("/projects");

		const notice = await findNotice(/Você entrou em 3 obras novas/);
		expect(notice).toHaveTextContent(
			"Rafael Souza e Marina Costa adicionaram você.",
		);
		expect(within(notice).queryByText("RS")).toBeNull();
	});

	test("new project notice uses the singular when one person added every project", async () => {
		stubProjects(
			listOf(
				[obra(1, true), obra(2, true)],
				[
					{ id: project(1).id, name: "Obra 1", addedBy: "Rafael Souza" },
					{ id: project(2).id, name: "Obra 2", addedBy: "Rafael Souza" },
				],
			),
		);

		renderAt("/projects");

		expect(await findNotice()).toHaveTextContent(
			"Rafael Souza adicionou você.",
		);
	});

	test("new project notice starts leaving before dismiss answers when motion is reduced", async () => {
		withReducedMotion(true);
		let release: (response: Response) => void = () => {};
		const dismissals: string[] = [];
		stubProjects((url, init) => {
			if (url.pathname === "/api/me/new-projects/dismiss") {
				dismissals.push(init?.method ?? "");
				return new Promise((resolve) => {
					release = resolve;
				});
			}
			return listOf(
				[obra(1, true, "Residencial Aurora")],
				[{ id: AURORA, name: "Residencial Aurora", addedBy: "Rafael Souza" }],
			)(url, init);
		});

		renderAt("/projects");
		const notice = await findNotice();
		await userEvent.click(
			within(notice).getByRole("button", { name: "Fechar aviso" }),
		);

		expect(document.querySelector("[data-leaving='true']")).not.toBeNull();
		expect(dismissals).toEqual(["POST"]);
		expect(
			within(cardOf("Residencial Aurora")).getByText("Nova"),
		).toBeInTheDocument();
		release(new Response(null, { status: 204 }));
		await waitFor(() => {
			expect(screen.queryByText(/adicionou você/)).toBeNull();
		});
	});

	test("new project notice collapses before it leaves when motion is allowed", async () => {
		let release: (response: Response) => void = () => {};
		const dismissals: string[] = [];
		stubProjects((url, init) => {
			if (url.pathname === "/api/me/new-projects/dismiss") {
				dismissals.push(init?.method ?? "");
				return new Promise((resolve) => {
					release = resolve;
				});
			}
			return listOf(
				[obra(1, true, "Residencial Aurora")],
				[{ id: AURORA, name: "Residencial Aurora", addedBy: "Rafael Souza" }],
			)(url, init);
		});

		renderAt("/projects");
		const notice = await findNotice();
		const close = within(notice).getByRole("button", {
			name: "Fechar aviso",
		});
		await userEvent.click(close);
		expect(document.querySelector("[data-leaving='true']")).not.toBeNull();
		await userEvent.click(close);

		expect(dismissals).toEqual(["POST"]);
		expect(notice).toBeInTheDocument();
		release(new Response(null, { status: 204 }));
		await waitFor(() => {
			expect(screen.queryByText(/adicionou você/)).toBeNull();
		});
	});

	test("new project notice drops the project opened when the person went back before it finished loading (RF-143)", async () => {
		const aurora = obra(1, true, "Residencial Aurora");
		const lago = obra(2, true, "Casa do Lago");
		let opened = false;
		let noticeReads = 0;
		let release: () => void = () => {};
		const detailHeld = new Promise<void>((resolve) => {
			release = resolve;
		});
		stubProjects((url, init) => {
			if (url.pathname === `/api/projects/${aurora.id}`) {
				return detailHeld.then(() => {
					opened = true;
					return new Response(JSON.stringify(aurora), { status: 200 });
				});
			}
			if (url.pathname === "/api/me/new-projects") noticeReads += 1;
			const unopened = [
				...(opened ? [] : [{ ...aurora, addedBy: "Rafael Souza" }]),
				{ ...lago, addedBy: "Rafael Souza" },
			];
			return listOf(
				[{ ...aurora, isNew: !opened }, lago],
				unopened.map(({ id, name, addedBy }) => ({ id, name, addedBy })),
			)(url, init);
		});

		renderAt("/projects");
		await findNotice(/Você entrou em 2 obras novas/);
		await userEvent.click(cardOf("Residencial Aurora"));
		await userEvent.click(await screen.findByRole("link", { name: "Obras" }));
		await waitFor(() => {
			expect(noticeReads).toBe(2);
		});
		expect(await findNotice(/Você entrou em 2 obras novas/)).toBeVisible();

		release();

		await waitFor(() => {
			expect(screen.queryByText(/Você entrou em 2 obras novas/)).toBeNull();
		});
		expect(await findNotice()).toHaveTextContent(
			"Rafael Souza adicionou você à Casa do Lago",
		);
	});

	test("new project notice comes back when dismiss fails and the badge stays", async () => {
		stubProjects((url, init) => {
			if (url.pathname === "/api/me/new-projects/dismiss") {
				return problem(500, "INTERNAL");
			}
			return listOf(
				[obra(1, true, "Residencial Aurora")],
				[{ id: AURORA, name: "Residencial Aurora", addedBy: "Rafael Souza" }],
			)(url, init);
		});

		renderAt("/projects");
		const notice = await findNotice();
		await userEvent.click(
			within(notice).getByRole("button", { name: "Fechar aviso" }),
		);

		await waitFor(() => {
			expect(document.querySelector("[data-leaving='true']")).toBeNull();
		});
		expect(notice).toBeInTheDocument();
		expect(screen.getByText(/adicionou você/)).toHaveTextContent(
			"Rafael Souza adicionou você à Residencial Aurora",
		);
		expect(
			within(cardOf("Residencial Aurora")).getByText("Nova"),
		).toBeInTheDocument();
	});
});
