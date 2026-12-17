import { EMAIL_NOT_SENT, INVITATION_RESEND_TOO_SOON } from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { invitationsServer, pendingInvitation } from "@/test/invitationsApi";
import { openPeople, pick, user, viewerOnly } from "@/test/peopleApi";
import { problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import { CASA_MOINHOS, RESIDENCIAL_AURORA } from "@/test/teamAdditionsApi";

const BRUNO = "bruno.teixeira@canteiro.test";
const LUCIA = "lucia.lopes@canteiro.test";
const PAULA = "paula.rocha@canteiro.test";
const menu = (email: string) => `Ações do convite de ${email}`;
const invites = () => screen.findByRole("region", { name: "Convites" });
const inviteRow = async (email: string) => {
	const rows = within(await invites()).getAllByRole("listitem");
	const row = rows.find((each) => within(each).queryByText(email));
	if (!row) throw new Error(`No invitation row for ${email}`);
	return within(row);
};

function openInvitations(
	options: Parameters<typeof invitationsServer>[0],
	viewport: "phone" | "desktop" = "desktop",
) {
	const server = invitationsServer(options);
	openPeople("/people", {
		viewport,
		api: server.handler,
		people: viewerOnly(),
	});
	return server;
}

describe("people invitations (#522)", () => {
	afterEach(resetStubsAndToasts);

	test("P1: shows the invitation section first with a count, default roles and desktop projects, even with only the admin", async () => {
		const mixed = pendingInvitation({ email: BRUNO, role: "manager" });
		const server = openInvitations({
			invitations: [
				{
					...mixed,
					projects: [
						{
							projectId: CASA_MOINHOS.id,
							name: CASA_MOINHOS.name,
							role: "assistant",
						},
						{
							projectId: RESIDENCIAL_AURORA.id,
							name: RESIDENCIAL_AURORA.name,
							role: "manager",
						},
					],
				},
				pendingInvitation({ email: LUCIA, project: null }),
				pendingInvitation({ email: PAULA, role: "admin" }),
			],
		});
		const section = await invites();
		const people = screen.getByRole("region", { name: "Na construtora" });
		expect(section.compareDocumentPosition(people)).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING,
		);
		expect(within(section).getByText("3 convites")).toBeInTheDocument();
		expect(within(people).getByText("1 pessoa")).toBeInTheDocument();
		expect(screen.queryByText("Só você por aqui")).not.toBeInTheDocument();
		const mixedRow = await inviteRow(BRUNO);
		expect(mixedRow.getByText("Gerente")).toBeVisible();
		expect(
			mixedRow.getByText("Casa Moinhos, Residencial Aurora"),
		).toBeVisible();
		expect((await inviteRow(LUCIA)).getByText("sem obra")).toBeVisible();
		expect((await inviteRow(PAULA)).getByText("Todas as obras")).toBeVisible();
		expect(server.reads).toEqual(["organization"]);
	});

	test("filters invitations on the phone by their e-mail, independent of the people results", async () => {
		openInvitations(
			{
				invitations: [
					pendingInvitation({ email: BRUNO }),
					pendingInvitation({ email: LUCIA }),
				],
			},
			"phone",
		);
		await invites();
		const search = screen.getByRole("textbox", {
			name: "Buscar por nome ou e-mail",
		});
		await user.type(search, "BRUNO.TEIXEIRA@");
		const section = within(await invites());
		expect(section.getAllByRole("listitem")).toHaveLength(1);
		expect(section.getByText(BRUNO)).toBeVisible();
		expect(section.queryByText(LUCIA)).not.toBeInTheDocument();
		expect(screen.getByText("Ninguém com esse nome.")).toBeVisible();
		await user.type(search, "sem-correspondencia");
		expect(
			screen.queryByRole("region", { name: "Convites" }),
		).not.toBeInTheDocument();
	});

	test("P3: opens the invitation menu with Resend and Cancel", async () => {
		openInvitations({ invitations: [pendingInvitation({ email: BRUNO })] });
		await user.click(await screen.findByRole("button", { name: menu(BRUNO) }));
		const actions = within(screen.getByRole("menu"));
		expect(actions.getAllByRole("menuitem")).toHaveLength(2);
		expect(actions.getByRole("menuitem", { name: "Reenviar" })).toBeVisible();
		expect(
			actions.getByRole("menuitem", { name: "Cancelar convite" }),
		).toBeVisible();
	});

	test("P4: a resent invitation moves from Vencido to Vence em 7 dias", async () => {
		const expired = pendingInvitation({ email: BRUNO, daysLeft: -2 });
		const server = openInvitations({ invitations: [expired] });
		expect((await inviteRow(BRUNO)).getByText("Vencido")).toBeVisible();
		await pick(menu(BRUNO), "Reenviar");
		expect(
			await screen.findByText(/^Convite reenviado\. Vale até \d\d\/\d\d\.$/),
		).toBeVisible();
		expect((await inviteRow(BRUNO)).getByText("Vence em 7 dias")).toBeVisible();
		expect(server.calls).toEqual([{ action: "resend", id: expired.id }]);
	});

	test("P5: cancels without a confirmation and Undo restores the invitation", async () => {
		const invitation = pendingInvitation({ email: BRUNO });
		const server = openInvitations({
			invitations: [invitation, pendingInvitation({ email: LUCIA })],
		});
		await pick(menu(BRUNO), "Cancelar convite");
		expect(await screen.findByText("Convite cancelado")).toBeVisible();
		expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
		expect(within(await invites()).queryByText(BRUNO)).not.toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Desfazer" }));
		await waitFor(() =>
			expect(server.calls).toEqual([
				{ action: "cancel", id: invitation.id },
				{ action: "undo-cancel", id: invitation.id },
			]),
		);
		expect(await screen.findByText(BRUNO)).toBeVisible();
	});

	test("shows Não enviado before any resend even if the invitation is also expired", async () => {
		openInvitations({
			invitations: [
				pendingInvitation({ email: BRUNO, daysLeft: -2, sent: false }),
			],
		});
		const row = await inviteRow(BRUNO);
		expect(row.getByText("Não enviado")).toBeVisible();
		expect(row.queryByText("Vencido")).not.toBeInTheDocument();
	});

	test.each([
		[429, INVITATION_RESEND_TOO_SOON, "Espere 1 minuto para reenviar."],
		[503, EMAIL_NOT_SENT, "O e-mail não saiu. Tente de novo em 1 minuto."],
	])(
		"uses the Equipe message on resend failure %i",
		async (status, code, message) => {
			const invitation = pendingInvitation({ email: BRUNO });
			const server = openInvitations({
				invitations: [invitation],
				act: () => {
					if (status === 503) server.update(invitation.id, { sent: false });
					return problem(status, code);
				},
			});
			await pick(menu(BRUNO), "Reenviar");
			expect(await screen.findByText(message)).toBeVisible();
			const row = await inviteRow(BRUNO);
			expect(
				row.getByText(status === 503 ? "Não enviado" : "Vence em 7 dias"),
			).toBeVisible();
		},
	);
});
