import { PROJECT_DELIVERED, PROJECT_NOT_FOUND } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, onTestFinished, test, vi } from "vitest";
import {
	auroraTeam,
	choose,
	chosenNames,
	chosenRow,
	dialog,
	invite,
	openAddPeople,
	submitButton,
	user,
} from "@/test/addPeopleScreen";
import { invitationsServer } from "@/test/invitationsApi";
import { problem, renderAt } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { expiringServer, signInAgain } from "@/test/sessionExpiry";
import { combine } from "@/test/structureApi/combine";
import type { Reply } from "@/test/structureApi/tree";
import {
	CASA_MOINHOS,
	RESIDENCIAL_AURORA,
	teamAdditionsServer,
} from "@/test/teamAdditionsApi";
import { casaMoinhosTeam } from "@/test/teamApi";
import { TEAM_PATH, teamScreenApi } from "@/test/teamScreen";

afterEach(() => {
	resetStubsAndToasts();
	localStorage.clear();
});

const BRUNO = "bruno.teixeira@gmail.com";
const LUCIA = "lucia.prado@gmail.com";

const firstAttempt =
	(reply: () => Reply) =>
	(_write: unknown, attempt: number): Reply | undefined =>
		attempt === 1 ? reply() : undefined;

const formClosed = () =>
	waitFor(() =>
		expect(
			screen.queryByRole("dialog", { name: "Adicionar pessoas" }),
		).toBeNull(),
	);

const invitesOnTeam = async () =>
	within(await screen.findByRole("region", { name: "Convites" }));

function watchScrolling() {
	const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
	onTestFinished(() => scrollIntoView.mockRestore());
	return (element: Element) =>
		scrollIntoView.mock.contexts
			.filter((each): each is Element => each instanceof Element)
			.some((each) => each.contains(element));
}

describe("sending invites from Adicionar pessoas (issue #463)", () => {
	test("a mixed batch adds the member, then invites the e-mail, and confirms both", async () => {
		const { additions, invitations } = await openAddPeople();
		await choose("gui", "Guilherme Moura");
		await invite(BRUNO);

		await user.click(submitButton("Adicionar 2 pessoas"));

		expect(
			await screen.findByText("1 pessoa adicionada e 1 convite enviado"),
		).toBeVisible();
		await formClosed();
		expect(additions.writes).toEqual([
			{
				people: [{ userId: "guilherme-moura", role: "assistant" }],
				projectIds: [CASA_MOINHOS.id],
			},
		]);
		expect(invitations.writes).toEqual([
			{
				invitations: [{ email: BRUNO, role: "assistant" }],
				projectIds: [CASA_MOINHOS.id],
			},
		]);
		expect((await invitesOnTeam()).getByText(BRUNO)).toBeVisible();
	});

	test("an invite call that fails keeps only the invite rows, and Tentar de novo sends only the invites", async () => {
		const { additions, invitations } = await openAddPeople({
			invitations: {
				create: firstAttempt(() =>
					Promise.reject(new TypeError("Failed to fetch")),
				),
			},
		});
		await choose("gui", "Guilherme Moura");
		await invite(BRUNO);
		const broughtIntoView = watchScrolling();

		await user.click(submitButton("Adicionar 2 pessoas"));

		const alert = await dialog().findByRole("alert");
		expect(alert).toHaveTextContent("Não foi possível adicionar");
		expect(alert).toHaveTextContent("Confira sua conexão e tente de novo.");
		const summary = await dialog().findByText("1 pessoa adicionada");
		expect(summary).toBeVisible();
		expect(screen.getAllByText("1 pessoa adicionada")).toHaveLength(1);
		await waitFor(() => expect(broughtIntoView(summary)).toBe(true));
		expect(broughtIntoView(alert)).toBe(true);
		expect(chosenNames()).toEqual([BRUNO]);

		await user.click(submitButton("Tentar de novo"));

		expect(await screen.findByText("1 convite enviado")).toBeVisible();
		await formClosed();
		expect(additions.writes).toHaveLength(1);
		expect(invitations.writes).toHaveLength(2);
		expect(invitations.writes[1]).toEqual(invitations.writes[0]);
	});

	test("a batch with only invites makes only the invite call", async () => {
		const { additions, invitations } = await openAddPeople({
			role: "manager",
		});
		await invite(BRUNO);

		await user.click(submitButton("Adicionar 1 pessoa"));

		expect(await screen.findByText("1 convite enviado")).toBeVisible();
		expect(additions.writes).toEqual([]);
		expect(invitations.writes).toEqual([
			{
				invitations: [{ email: BRUNO, role: "assistant" }],
				projectIds: [CASA_MOINHOS.id],
			},
		]);
	});

	test("an e-mail already in the organization stays in the form with its sentence, and the rest is confirmed", async () => {
		await openAddPeople({ invitations: { members: [LUCIA] } });
		await invite(BRUNO);
		await invite(LUCIA);
		const broughtIntoView = watchScrolling();

		await user.click(submitButton("Adicionar 2 pessoas"));

		const summary = await dialog().findByText("1 convite enviado");
		expect(summary).toBeVisible();
		expect(screen.getAllByText("1 convite enviado")).toHaveLength(1);
		await waitFor(() => expect(broughtIntoView(summary)).toBe(true));
		expect(chosenNames()).toEqual([LUCIA]);
		expect(
			chosenRow(LUCIA).getByText("Já é da construtora. Busque pelo nome."),
		).toBeVisible();
		expect(dialog().queryByText("Não foi possível adicionar")).toBeNull();
	});

	test.each([
		[
			409,
			PROJECT_DELIVERED,
			"Uma das obras já foi entregue. Atualize a lista de obras.",
		],
		[
			404,
			PROJECT_NOT_FOUND,
			"Uma das obras não existe mais. Atualize a lista de obras.",
		],
		[403, "FORBIDDEN", "Você não pode mais adicionar pessoas a estas obras."],
	])(
		"answers %i %s on the invite call with its own phrase and no Tentar de novo",
		async (status, code, phrase) => {
			const { additions } = await openAddPeople({
				invitations: { create: firstAttempt(() => problem(status, code)) },
			});
			await invite(BRUNO);
			const readsBefore = additions.projectReads.count;

			await user.click(submitButton("Adicionar 1 pessoa"));

			const alert = await dialog().findByRole("alert");
			expect(alert).toHaveTextContent("Não foi possível adicionar");
			expect(alert).toHaveTextContent(phrase);
			expect(
				dialog().queryByRole("button", { name: "Tentar de novo" }),
			).toBeNull();
			expect(chosenNames()).toEqual([BRUNO]);
			await waitFor(() =>
				expect(additions.projectReads.count).toBe(readsBefore + 1),
			);
		},
	);

	test("an invite whose e-mail did not go out closes the form with the notice, and the Equipe offers Reenviar", async () => {
		await openAddPeople({ invitations: { unsent: [BRUNO] } });
		await invite(BRUNO);

		await user.click(submitButton("Adicionar 1 pessoa"));

		expect(
			await screen.findByText(
				"1 convite não enviado. Reenvie pelo menu do convite.",
			),
		).toBeVisible();
		await formClosed();
		const invites = await invitesOnTeam();
		expect(invites.getByText("Não enviado")).toBeVisible();
		await user.click(
			invites.getByRole("button", { name: `Ações do convite de ${BRUNO}` }),
		);
		expect(
			within(await screen.findByRole("menu")).getByRole("menuitem", {
				name: "Reenviar",
			}),
		).toBeVisible();
	});

	test("the session ends on the invite call, and signing in brings the form back with the people and the e-mails", async () => {
		const team = casaMoinhosTeam("admin");
		const additions = teamAdditionsServer({
			teams: { [CASA_MOINHOS.id]: team, [RESIDENCIAL_AURORA.id]: auroraTeam() },
		});
		const server = expiringServer(
			combine(
				additions.handler,
				invitationsServer().handler,
				teamScreenApi({ role: "admin", team }).handler,
			),
		);
		renderAt(TEAM_PATH);
		await user.click(
			await screen.findByRole("button", { name: "Adicionar pessoas" }),
		);
		await choose("gui", "Guilherme Moura");
		await invite(BRUNO);
		server.expireNextWrite("/api/invitations");

		await user.click(submitButton("Adicionar 2 pessoas"));
		await signInAgain();

		await screen.findByRole("dialog", { name: "Adicionar pessoas" });
		expect(chosenNames()).toEqual(["Guilherme Moura", BRUNO]);
		expect(chosenRow(BRUNO).getByText("Convite")).toBeVisible();
		expect(server.writes).toEqual([
			"POST /api/organization/team-additions",
			"POST /api/invitations",
		]);
	});
});
