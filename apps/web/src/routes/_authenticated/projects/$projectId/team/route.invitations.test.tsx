import {
	EMAIL_NOT_SENT,
	INVITATION_ALREADY_PENDING,
	INVITATION_NOT_CANCELLED,
	INVITATION_NOT_FOUND,
	INVITATION_NOT_PENDING,
	INVITATION_RESEND_TOO_SOON,
	type Invitation,
	type ProjectAccessRole,
} from "@bluprint/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vitest";
import { openTeamWithAdditions, user } from "@/test/addPeopleScreen";
import {
	type InvitationAction,
	type InvitationCall,
	type invitationsServer,
	pendingInvitation,
} from "@/test/invitationsApi";
import { json, problem } from "@/test/renderApp";
import { resetStubsAndToasts } from "@/test/resetStubsAndToasts";
import type { Reply } from "@/test/structureApi/tree";
import { filter, onProject } from "@/test/teamScreen";

afterEach(resetStubsAndToasts);

const BRUNO = "bruno.teixeira@gmail.com";
const LUCIA = "lucia.prado@gmail.com";
const DAY_MS = 24 * 60 * 60 * 1000;
const SAVE_FAILED =
	"Não foi possível salvar. Confira sua conexão e tente de novo.";

const invites = () => within(screen.getByRole("region", { name: "Convites" }));

const invitedEmails = () =>
	invites()
		.queryAllByRole("listitem")
		.map((row) => within(row).getByText(/@/).textContent);

const inviteRow = (email: string) => {
	const row = invites().getByText(email).closest("li");
	if (!row) throw new Error(`No invite row for ${email}`);
	return within(row);
};

async function chooseFromInviteMenu(email: string, item: string) {
	await user.click(
		screen.getByRole("button", { name: `Ações do convite de ${email}` }),
	);
	await user.click(
		within(await screen.findByRole("menu")).getByRole("menuitem", {
			name: item,
		}),
	);
}

type Server = ReturnType<typeof invitationsServer>;
type Act = (call: InvitationCall, server: Server) => Reply | undefined;

const onAction =
	(
		action: InvitationAction,
		reply: () => Reply,
		meanwhile?: (server: Server, id: string) => void,
	): Act =>
	(call, server) => {
		if (call.action !== action) return undefined;
		meanwhile?.(server, call.id);
		return reply();
	};

async function openWithInvites(
	invitations: Invitation[],
	{ role = "admin", act }: { role?: ProjectAccessRole; act?: Act } = {},
) {
	let server: Server | undefined;
	const opened = await openTeamWithAdditions({
		role,
		invitations: {
			invitations,
			...(act && { act: (call) => server && act(call, server) }),
		},
	});
	server = opened.invitations;
	if (invitations.length > 0) {
		await screen.findByRole("region", { name: "Convites" });
	}
	return opened;
}

const dayMonth = (iso: string) => {
	const date = new Date(iso);
	const pad = (value: number) => String(value).padStart(2, "0");
	return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;
};

describe("pending invites on the Equipe (issue #463)", () => {
	test("E6: Convites comes before Na obra with its count, each row with the e-mail, the role on the project and the days left rounded up", async () => {
		await openWithInvites([
			pendingInvitation({ email: BRUNO, daysLeft: 4.5 }),
			pendingInvitation({ email: LUCIA, role: "manager", daysLeft: -1 }),
		]);

		const section = screen.getByRole("region", { name: "Convites" });
		expect(
			section.compareDocumentPosition(
				screen.getByRole("region", { name: "Na obra" }),
			) & Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		expect(section).toHaveTextContent("2 convites");
		expect(invitedEmails()).toEqual([BRUNO, LUCIA]);
		expect(inviteRow(BRUNO).getByText("Assistente")).toBeVisible();
		expect(inviteRow(BRUNO).getByText("Vence em 5 dias")).toBeVisible();
		expect(inviteRow(LUCIA).getByText("Gerente")).toBeVisible();
		expect(inviteRow(LUCIA).getByText("Vencido")).toBeVisible();
	});

	test("Não enviado wins over Vencido when the e-mail did not go out", async () => {
		await openWithInvites([
			pendingInvitation({ email: BRUNO, daysLeft: -2, sent: false }),
		]);

		expect(inviteRow(BRUNO).getByText("Não enviado")).toBeVisible();
		expect(inviteRow(BRUNO).queryByText("Vencido")).toBeNull();
	});

	test("the search reaches the invite's e-mail and the role filter its role, while the filter counts only people", async () => {
		await openWithInvites(
			[
				pendingInvitation({ email: BRUNO }),
				pendingInvitation({ email: LUCIA, role: "manager" }),
			],
			{ role: "manager" },
		);

		await user.type(
			screen.getByRole("textbox", { name: "Buscar por nome" }),
			"lucia",
		);
		expect(invitedEmails()).toEqual([LUCIA]);
		expect(onProject().getByText("Ninguém com esse nome.")).toBeVisible();

		await user.click(screen.getByRole("button", { name: "Limpar busca" }));
		await user.click(filter(/^Assistente/));
		expect(invitedEmails()).toEqual([BRUNO]);
		expect(filter(/^Todos/)).toHaveAccessibleName("Todos, 9");
		expect(filter(/^Gerente/)).toHaveAccessibleName("Gerente, 1");
		expect(filter(/^Assistente/)).toHaveAccessibleName("Assistente, 7");
	});

	test("the assistant's Equipe neither reads the invites nor shows them", async () => {
		const { invitations } = await openTeamWithAdditions({
			role: "assistant",
			invitations: { invitations: [pendingInvitation({ email: BRUNO })] },
		});

		expect(screen.queryByRole("region", { name: "Convites" })).toBeNull();
		expect(invitations.reads).toEqual([]);
	});

	test("an invite the viewer cannot change has no menu", async () => {
		await openWithInvites([
			pendingInvitation({ email: BRUNO, canManage: false }),
		]);

		expect(
			screen.queryByRole("button", { name: `Ações do convite de ${BRUNO}` }),
		).toBeNull();
	});

	test("Reenviar confirms the new date, and the marker goes back to Vence em 7 dias", async () => {
		const invitation = pendingInvitation({ email: BRUNO, daysLeft: 2 });
		const expiresAt = new Date(Date.now() + 7 * DAY_MS - 60_000).toISOString();
		const { invitations } = await openWithInvites([invitation], {
			act: onAction(
				"resend",
				() => json({ ...invitation, expiresAt }),
				(server, id) => server.update(id, { expiresAt }),
			),
		});
		expect(inviteRow(BRUNO).getByText("Vence em 2 dias")).toBeVisible();

		await chooseFromInviteMenu(BRUNO, "Reenviar");

		expect(
			await screen.findByText(
				`Convite reenviado. Vale até ${dayMonth(expiresAt)}.`,
			),
		).toBeVisible();
		expect(inviteRow(BRUNO).getByText("Vence em 7 dias")).toBeVisible();
		expect(invitations.calls).toEqual([
			{ action: "resend", id: invitation.id },
		]);
	});

	test("Reenviar answered 429 asks to wait a minute and keeps the row as it was", async () => {
		await openWithInvites([pendingInvitation({ email: BRUNO, daysLeft: 2 })], {
			act: onAction("resend", () => problem(429, INVITATION_RESEND_TOO_SOON)),
		});

		await chooseFromInviteMenu(BRUNO, "Reenviar");

		expect(
			await screen.findByText("Espere 1 minuto para reenviar."),
		).toBeVisible();
		expect(inviteRow(BRUNO).getByText("Vence em 2 dias")).toBeVisible();
	});

	test("Reenviar answered 503 says the e-mail did not go out and marks the row Não enviado", async () => {
		await openWithInvites([pendingInvitation({ email: BRUNO, daysLeft: 2 })], {
			act: onAction(
				"resend",
				() => problem(503, EMAIL_NOT_SENT),
				(server, id) => server.update(id, { sent: false }),
			),
		});

		await chooseFromInviteMenu(BRUNO, "Reenviar");

		expect(
			await screen.findByText("O e-mail não saiu. Tente de novo em 1 minuto."),
		).toBeVisible();
		expect(inviteRow(BRUNO).getByText("Não enviado")).toBeVisible();
	});

	test("Cancelar convite takes the row out with Convite cancelado, and Desfazer puts it back in its place", async () => {
		const bruno = pendingInvitation({ email: BRUNO });
		const { invitations } = await openWithInvites([
			bruno,
			pendingInvitation({ email: LUCIA }),
		]);

		await chooseFromInviteMenu(BRUNO, "Cancelar convite");

		expect(await screen.findByText("Convite cancelado")).toBeVisible();
		expect(invitedEmails()).toEqual([LUCIA]);

		await user.click(screen.getByRole("button", { name: "Desfazer" }));

		await waitFor(() => expect(invitedEmails()).toEqual([BRUNO, LUCIA]));
		expect(invitations.calls).toEqual([
			{ action: "cancel", id: bruno.id },
			{ action: "undo-cancel", id: bruno.id },
		]);
	});

	test.each([
		["Reenviar", 409, INVITATION_NOT_PENDING, "resend"],
		["Cancelar convite", 404, INVITATION_NOT_FOUND, "cancel"],
	] as const)(
		"%s answered %i %s takes the row out as no longer pending",
		async (item, status, code, action) => {
			await openWithInvites(
				[
					pendingInvitation({ email: BRUNO }),
					pendingInvitation({ email: LUCIA }),
				],
				{
					act: onAction(
						action,
						() => problem(status, code),
						(server, id) => server.forget(id),
					),
				},
			);

			await chooseFromInviteMenu(BRUNO, item);

			expect(
				await screen.findByText("Este convite não está mais pendente."),
			).toBeVisible();
			expect(invitedEmails()).toEqual([LUCIA]);
		},
	);

	test.each([
		[
			INVITATION_ALREADY_PENDING,
			"Já existe outro convite pendente para este e-mail.",
		],
		[INVITATION_NOT_CANCELLED, "Este convite não pode mais ser desfeito."],
	])("Desfazer answered 409 %s says %s", async (code, phrase) => {
		await openWithInvites(
			[
				pendingInvitation({ email: BRUNO }),
				pendingInvitation({ email: LUCIA }),
			],
			{ act: onAction("undo-cancel", () => problem(409, code)) },
		);
		await chooseFromInviteMenu(BRUNO, "Cancelar convite");
		await screen.findByText("Convite cancelado");

		await user.click(screen.getByRole("button", { name: "Desfazer" }));

		expect(await screen.findByText(phrase)).toBeVisible();
	});

	test("403 on a menu action says the invite can no longer be changed and reads the invites again", async () => {
		const { invitations } = await openWithInvites(
			[pendingInvitation({ email: BRUNO })],
			{ act: onAction("resend", () => problem(403, "FORBIDDEN")) },
		);
		const readsBefore = invitations.reads.length;

		await chooseFromInviteMenu(BRUNO, "Reenviar");

		expect(
			await screen.findByText("Você não pode mais mudar este convite."),
		).toBeVisible();
		await waitFor(() => expect(invitations.reads.length).toBe(readsBefore + 1));
	});

	test("a network failure on Cancelar convite puts the row back and says nothing was saved", async () => {
		await openWithInvites(
			[
				pendingInvitation({ email: BRUNO }),
				pendingInvitation({ email: LUCIA }),
			],
			{
				act: onAction(
					"cancel",
					() => Promise.reject(new TypeError("Failed to fetch")),
					(server) => server.goOffline(),
				),
			},
		);

		await chooseFromInviteMenu(BRUNO, "Cancelar convite");

		expect(await screen.findByText(SAVE_FAILED)).toBeVisible();
		expect(invitedEmails()).toEqual([BRUNO, LUCIA]);
	});
});
