import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { structureDraftKey } from "@/features/structure";
import {
	closedInvite,
	EMAIL,
	holdResponse,
	ID,
	LINK,
	networkFailure,
	noContent,
	ORG,
	openInvite,
	setup,
} from "@/test/inviteLink";
import { json, problem, signedIn } from "@/test/renderApp";

const PASSWORD = "primavera-de-andaimes-na-laje-24";
const clickAccept = async () =>
	userEvent.click(
		await screen.findByRole("button", { name: "Aceitar e entrar" }),
	);
const clickDecline = async () =>
	userEvent.click(await screen.findByRole("button", { name: "Recusar" }));

describe("invite link response and states (#87)", () => {
	afterEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	test("C6 locks the invitation e-mail and signs in to C7 without showing the ordinary footer", async () => {
		let checked = false;
		const { fetchMock } = setup({
			answer: () => {
				const state = checked
					? openInvite({ viewer: "invitee", hasAccount: true })
					: openInvite({ hasAccount: true });
				checked = true;
				return json(state);
			},
		});
		expect(await screen.findByLabelText("E-mail")).toHaveValue(EMAIL);
		expect(screen.getByLabelText("E-mail")).toHaveAttribute("readonly");
		expect(screen.queryByText(/Sem conta\?/)).not.toBeInTheDocument();
		await userEvent.type(
			screen.getByLabelText("Senha", { exact: true }),
			PASSWORD,
		);
		await userEvent.click(screen.getByRole("button", { name: "Entrar" }));
		expect(
			await screen.findByRole("heading", { name: "Aceitar o convite?" }),
		).toBeVisible();
		const signIn = fetchMock.mock.calls.find(([url]) =>
			String(url).endsWith("/api/auth/sign-in/email"),
		);
		expect(JSON.parse(String(signIn?.[1]?.body))).toMatchObject({
			email: EMAIL,
			password: PASSWORD,
		});
		expect(
			screen.getByRole("button", { name: "Aceitar e entrar" }),
		).toBeVisible();
		expect(screen.getByRole("button", { name: "Recusar" })).toBeVisible();
	});

	test.each([
		["expired", "Este convite venceu", "Peça um novo a Rafael Souza."],
		["used", "Este convite já foi usado", "Entre com a sua conta."],
		["cancelled", "Este convite foi cancelado", "Fale com quem convidou você."],
	] as const)(
		"shows the %s invitation page (C10 to C12)",
		async (state, title, detail) => {
			setup({ answer: () => json(closedInvite(state)) });
			expect(await screen.findByRole("heading", { name: title })).toBeVisible();
			expect(screen.getByText(detail)).toBeVisible();
			const enter = screen.queryByRole("link", { name: "Entrar" });
			if (state === "used") expect(enter).toHaveAttribute("href", "/login");
			else expect(enter).not.toBeInTheDocument();
		},
	);

	test("shows SessionSplash before lookup, then retries a network failure and shows the unknown-link text", async () => {
		const response = holdResponse();
		let checked = false;
		setup({
			answer: () => {
				if (checked) return json(closedInvite("expired", null));
				checked = true;
				return response.promise;
			},
		});
		expect(await screen.findByText("Verificando sua sessão…")).toBeVisible();
		response.reject(new TypeError("Failed to fetch"));
		expect(
			await screen.findByText("Não foi possível abrir o convite."),
		).toBeVisible();
		await userEvent.click(
			screen.getByRole("button", { name: "Tentar de novo" }),
		);
		expect(
			await screen.findByText("Peça um novo a quem convidou você."),
		).toBeVisible();
	});

	test("C9 only offers returning to the viewer's own projects", async () => {
		setup({
			answer: () =>
				json(openInvite({ viewer: "other_organization", hasAccount: true })),
		});
		expect(
			await screen.findByRole("heading", {
				name: "Este convite não pode ser aceito",
			}),
		).toBeVisible();
		expect(
			screen.getByText("Sua conta já faz parte de outra construtora."),
		).toBeVisible();
		expect(
			screen.getByRole("link", { name: "Ir para minhas obras" }),
		).toHaveAttribute("href", "/projects");
		expect(
			screen.queryByRole("button", { name: "Recusar" }),
		).not.toBeInTheDocument();
	});

	test("a session for another e-mail can sign out without responding to the invite, dropping its structure drafts (ADR 0086)", async () => {
		const draft = structureDraftKey(signedIn.user.id, ID);
		localStorage.setItem(draft, "{}");
		let checked = false;
		const { fetchMock, router } = setup({
			authenticated: true,
			answer: () => {
				const state = checked
					? openInvite()
					: openInvite({ viewer: "other_email" });
				checked = true;
				return json(state);
			},
		});
		expect(
			await screen.findByText("Este convite é para outro e-mail"),
		).toBeVisible();
		await userEvent.click(screen.getByRole("button", { name: "Sair" }));
		expect(await screen.findByText("Criar sua conta")).toBeVisible();
		expect(router.state.location.pathname).toBe(LINK);
		expect(
			fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/sign-out")),
		).toHaveLength(1);
		expect(
			fetchMock.mock.calls.some(([url]) =>
				/\/(accept|decline)$/.test(String(url)),
			),
		).toBe(false);
		expect(localStorage.getItem(draft)).toBeNull();
	});

	test.each([
		["accept", clickAccept],
		["decline", clickDecline],
	] as const)(
		"%s goes to the list on success and only accepting welcomes the member",
		async (action, click) => {
			const organizationName =
				action === "accept" ? ORG : "Construtora Açucena";
			const { traffic, router } = setup({
				authenticated: true,
				answer: () => json(openInvite({ viewer: "invitee", organizationName })),
				respond: noContent,
			});
			await click();
			expect(
				await screen.findByRole("heading", { name: "Obras" }),
			).toBeVisible();
			expect(traffic.filter(({ url }) => url.endsWith(`/${action}`))).toEqual([
				{
					url: `/api/invitations/${ID}/${action}`,
					body: undefined,
					method: "POST",
				},
			]);
			expect(router.history.length).toBe(1);
			if (action === "accept")
				expect(
					await screen.findByText(`Você entrou na ${organizationName}`),
				).toBeVisible();
			else
				expect(
					screen.queryByText(`Você entrou na ${organizationName}`),
				).not.toBeInTheDocument();
		},
	);

	test("accepting after joining an organization shows C9", async () => {
		setup({
			answer: () => json(openInvite({ viewer: "invitee" })),
			respond: () => problem(409, "ALREADY_IN_ORGANIZATION"),
		});
		await clickAccept();
		expect(
			await screen.findByText("Este convite não pode ser aceito"),
		).toBeVisible();
	});

	test.each([
		["accept", clickAccept],
		["decline", clickDecline],
	] as const)(
		"%s reads the link again when the invitation is no longer found",
		async (_action, click) => {
			let checked = false;
			setup({
				answer: () => {
					const state = checked
						? closedInvite("cancelled")
						: openInvite({ viewer: "invitee" });
					checked = true;
					return json(state);
				},
				respond: () => problem(404, "INVITATION_NOT_FOUND"),
			});
			await click();
			expect(
				await screen.findByText("Este convite foi cancelado"),
			).toBeVisible();
		},
	);

	test.each([
		["accept", clickAccept],
		["decline", clickDecline],
	] as const)(
		"%s after the session ended reads the link again and offers Entrar with the e-mail locked (ADR 0077)",
		async (_action, click) => {
			let checked = false;
			setup({
				answer: () => {
					const state = checked
						? openInvite({ hasAccount: true })
						: openInvite({ viewer: "invitee", hasAccount: true });
					checked = true;
					return json(state);
				},
				respond: () => problem(401, "UNAUTHORIZED"),
			});
			await click();
			expect(await screen.findByLabelText("E-mail")).toHaveValue(EMAIL);
			expect(screen.getByLabelText("E-mail")).toHaveAttribute("readonly");
			expect(screen.getByRole("button", { name: "Entrar" })).toBeVisible();
			expect(
				screen.queryByRole("button", { name: "Aceitar e entrar" }),
			).not.toBeInTheDocument();
		},
	);

	test.each([
		["accept", clickAccept],
		["decline", clickDecline],
	] as const)(
		"%s keeps the response controls on a network failure",
		async (_action, click) => {
			setup({
				answer: () => json(openInvite({ viewer: "invitee" })),
				respond: networkFailure,
			});
			await click();
			expect(
				await screen.findByText("Não foi possível responder ao convite."),
			).toBeVisible();
			expect(
				screen.getByText("Confira sua conexão e tente de novo."),
			).toBeVisible();
			expect(
				screen.getByRole("button", { name: "Aceitar e entrar" }),
			).toBeEnabled();
			expect(screen.getByRole("button", { name: "Recusar" })).toBeEnabled();
		},
	);
});
