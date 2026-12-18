import type { MyInvitation } from "@bluprint/shared";
import { onlineManager } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, test } from "vitest";
import { project, projectsApi, stubProjects } from "@/test/projectsApi";
import { type ApiHandler, json, problem, renderAt } from "@/test/renderApp";

const ORG = "Construtora Atlas";
const INVITER = "Rafael Souza";
const PROJECT = "Residencial Aurora";
const REPLY_FAILED =
	"Não foi possível responder ao convite. Confira sua conexão e tente de novo.";
const JOINED = {
	id: "0199a1f4-3c2e-7d5a-9b1e-2f4c6a8e0d13",
	name: ORG,
	role: "assistant" as const,
};

function invitation(
	id: string,
	overrides: Partial<MyInvitation> = {},
): MyInvitation {
	return {
		id,
		organizationName: ORG,
		invitedBy: INVITER,
		invitedByImage: null,
		role: "assistant",
		projects: [{ name: PROJECT, role: "assistant" }],
		expiresAt: "2026-12-22T15:00:00.000Z",
		...overrides,
	};
}

const ONE = invitation("0190b000-0000-7000-8000-000000000001");
const TWO = invitation("0190b000-0000-7000-8000-000000000002", {
	invitedBy: "Carla Mendes",
	projects: [{ name: "Casa Moinhos", role: "manager" }],
	role: "manager",
});

function empty() {
	return new Response(null, { status: 204 });
}

function openInvitations(invitations: unknown[], reply?: ApiHandler) {
	return stubProjects((url, init) => {
		const answered = reply?.(url, init);
		if (answered !== undefined) return answered;
		if (url.pathname === "/api/organization") {
			return problem(404, "ORGANIZATION_NOT_FOUND");
		}
		if (url.pathname === "/api/me/invitations") {
			return json({ invitations });
		}
		return undefined;
	});
}

function renderInvitations(invitations: unknown[], reply?: ApiHandler) {
	openInvitations(invitations, reply);
	renderAt("/projects");
}

async function cardOf(name: string) {
	const list = await screen.findByRole("list", { name: "Convites" });
	const card = within(list).getByText(name).closest("li");
	if (!(card instanceof HTMLElement)) {
		throw new Error("invitation text is not in a card");
	}
	return card;
}

describe("pending invitation", () => {
	afterEach(() => {
		toast.dismiss();
		onlineManager.setOnline(true);
	});

	test("shows one invitation card and no empty list (C8)", async () => {
		renderInvitations([ONE]);

		const card = await cardOf(INVITER);
		expect(card).toHaveTextContent(`${INVITER} convidou você`);
		expect(card).toHaveTextContent(ORG);
		expect(card).toHaveTextContent("Assistente");
		expect(card).toHaveTextContent(PROJECT);
		expect(within(card).getByRole("button", { name: "Recusar" })).toBeEnabled();
		expect(within(card).getByRole("button", { name: "Aceitar" })).toBeEnabled();
		expect(
			screen.queryByRole("heading", { name: "Nenhuma obra ainda" }),
		).not.toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Obras" })).toBeInTheDocument();
	});

	test("shows one card per invitation (C8)", async () => {
		renderInvitations([ONE, TWO]);

		const list = await screen.findByRole("list", { name: "Convites" });
		const cards = within(list).getAllByRole("listitem");
		expect(cards).toHaveLength(2);
		expect(cards[0]).toHaveTextContent(INVITER);
		expect(cards[1]).toHaveTextContent("Carla Mendes");
		expect(cards[1]).toHaveTextContent("Gerente");
		expect(cards[1]).toHaveTextContent("Casa Moinhos");
	});

	test("explains an empty invitation list (C8b)", async () => {
		renderInvitations([]);

		expect(
			await screen.findByRole("heading", { name: "Nenhuma obra ainda" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Quando alguém convidar você, o convite aparece aqui."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("list", { name: "Convites" }),
		).not.toBeInTheDocument();
	});

	test("accept shows the project list and the join notice", async () => {
		let joined = false;
		let releaseProjects: () => void = () => {};
		const projectsAfterJoin = new Promise<void>((resolve) => {
			releaseProjects = resolve;
		});
		renderInvitations([ONE], (url, init) => {
			if (url.pathname === "/api/organization") {
				return joined ? json(JOINED) : problem(404, "ORGANIZATION_NOT_FOUND");
			}
			if (url.pathname.endsWith("/accept") && init?.method === "POST") {
				joined = true;
				return empty();
			}
			if (url.pathname === "/api/projects") {
				if (!joined) {
					return json({
						items: [],
						total: 0,
						counts: { active: 0, delivered: 0 },
					});
				}
				return projectsAfterJoin.then(() =>
					json({
						items: [{ ...project(1, "assistant"), name: PROJECT }],
						total: 1,
						counts: { active: 1, delivered: 0 },
					}),
				);
			}
			return undefined;
		});

		await userEvent.click(
			await screen.findByRole("button", { name: "Aceitar" }),
		);

		expect(
			await screen.findByText(`Você entrou na ${ORG}`),
		).toBeInTheDocument();
		await waitFor(() => {
			expect(
				screen.queryByRole("list", { name: "Convites" }),
			).not.toBeInTheDocument();
		});
		expect(
			screen.queryByRole("heading", { name: "Nenhuma obra por aqui" }),
		).not.toBeInTheDocument();
		expect(
			screen.queryByText(
				"Crie a primeira obra da construtora para começar a mapear pendências.",
			),
		).not.toBeInTheDocument();
		releaseProjects();
		expect(
			await screen.findByRole("list", { name: "Obras" }),
		).toHaveTextContent(PROJECT);
	});

	test("decline removes that card and keeps the other", async () => {
		renderInvitations([ONE, TWO], (url, init) => {
			if (url.pathname.endsWith("/decline") && init?.method === "POST") {
				return empty();
			}
			return undefined;
		});

		const first = await cardOf(INVITER);
		await userEvent.click(
			within(first).getByRole("button", { name: "Recusar" }),
		);

		await waitFor(() => {
			expect(screen.queryByText(INVITER)).not.toBeInTheDocument();
		});
		expect(screen.getByText("Carla Mendes")).toBeInTheDocument();
	});

	test("declining the last invitation shows the empty list (C8b)", async () => {
		renderInvitations([ONE], (url, init) => {
			if (url.pathname.endsWith("/decline") && init?.method === "POST") {
				return empty();
			}
			return undefined;
		});

		await userEvent.click(
			await screen.findByRole("button", { name: "Recusar" }),
		);

		expect(
			await screen.findByRole("heading", { name: "Nenhuma obra ainda" }),
		).toBeInTheDocument();
	});

	test("a closed invitation leaves with a notice", async () => {
		renderInvitations([ONE], (url, init) => {
			if (url.pathname.endsWith("/accept") && init?.method === "POST") {
				return problem(409, "INVITATION_NOT_OPEN");
			}
			return undefined;
		});

		await userEvent.click(
			await screen.findByRole("button", { name: "Aceitar" }),
		);

		expect(
			await screen.findByText("Este convite não vale mais."),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("list", { name: "Convites" }),
		).not.toBeInTheDocument();
	});

	test("an unknown invitation leaves with the same notice", async () => {
		renderInvitations([ONE], (url, init) => {
			if (url.pathname.endsWith("/decline") && init?.method === "POST") {
				return problem(404, "INVITATION_NOT_FOUND");
			}
			return undefined;
		});

		await userEvent.click(
			await screen.findByRole("button", { name: "Recusar" }),
		);

		expect(
			await screen.findByText("Este convite não vale mais."),
		).toBeInTheDocument();
		expect(
			screen.queryByText(`${INVITER} convidou você`),
		).not.toBeInTheDocument();
	});

	test("an account that already joined reloads the project list", async () => {
		let joined = false;
		renderInvitations([ONE], (url, init) => {
			if (url.pathname === "/api/organization") {
				return joined ? json(JOINED) : problem(404, "ORGANIZATION_NOT_FOUND");
			}
			if (url.pathname.endsWith("/accept") && init?.method === "POST") {
				joined = true;
				return problem(409, "ALREADY_IN_ORGANIZATION");
			}
			if (url.pathname === "/api/projects") {
				return json(
					joined
						? {
								items: [{ ...project(1, "assistant"), name: PROJECT }],
								total: 1,
								counts: { active: 1, delivered: 0 },
							}
						: {
								items: [],
								total: 0,
								counts: { active: 0, delivered: 0 },
							},
				);
			}
			return undefined;
		});

		await userEvent.click(
			await screen.findByRole("button", { name: "Aceitar" }),
		);

		expect(
			await screen.findByRole("list", { name: "Obras" }),
		).toHaveTextContent(PROJECT);
		expect(screen.queryByText(`Você entrou na ${ORG}`)).not.toBeInTheDocument();
	});

	test("a network failure keeps the card and the phrase", async () => {
		renderInvitations([ONE], (url, init) => {
			if (url.pathname.endsWith("/accept") && init?.method === "POST") {
				return Promise.reject(new TypeError("Failed to fetch"));
			}
			return undefined;
		});

		await userEvent.click(
			await screen.findByRole("button", { name: "Aceitar" }),
		);

		const card = await cardOf(INVITER);
		expect(card).toHaveTextContent(REPLY_FAILED);
		expect(within(card).getByRole("button", { name: "Aceitar" })).toBeEnabled();
	});

	test("replying with no connection keeps the card and the phrase", async () => {
		renderInvitations([ONE], (url, init) => {
			if (url.pathname.endsWith("/accept") && init?.method === "POST") {
				return Promise.reject(new TypeError("Failed to fetch"));
			}
			return undefined;
		});

		const accept = await screen.findByRole("button", { name: "Aceitar" });
		act(() => onlineManager.setOnline(false));
		await userEvent.click(accept);

		const card = await cardOf(INVITER);
		expect(await within(card).findByText(REPLY_FAILED)).toBeInTheDocument();
		expect(within(card).getByRole("button", { name: "Aceitar" })).toBeEnabled();
	});

	test("an admin invitation shows every project instead of names", async () => {
		renderInvitations([invitation(ONE.id, { role: "admin", projects: [] })]);

		const card = await cardOf(INVITER);
		expect(card).toHaveTextContent("Admin");
		expect(card).toHaveTextContent("Todas as obras");
		expect(card).not.toHaveTextContent(PROJECT);
	});

	test("an invitation with no project hides the project line", async () => {
		renderInvitations([invitation(ONE.id, { projects: [] })]);

		const card = await cardOf(INVITER);
		expect(card).toHaveTextContent("Assistente");
		expect(card).not.toHaveTextContent("Todas as obras");
		expect(card).not.toHaveTextContent(PROJECT);
	});

	test("an account with an organization does not ask for invitations", async () => {
		const { fetchMock } = stubProjects(projectsApi(1));
		renderAt("/projects");

		expect(await screen.findByText("Obra 1")).toBeInTheDocument();
		const asked = fetchMock.mock.calls.some(([input]) =>
			String(input).includes("/api/me/invitations"),
		);
		expect(asked).toBe(false);
	});
});
