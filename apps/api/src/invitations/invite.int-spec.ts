import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInvitationsResultSchema } from "@bluprint/shared";
import { and, eq, TransactionRollbackError } from "drizzle-orm";
import { expectProblem } from "../../test/people-support";
import {
	INVITATIONS,
	invitationRow,
	invite,
	inviteRequest,
	mailTo,
	newEmail,
	tokenIn,
	useInvitationWorld,
} from "../../test/invitations-support";
import { holderPid, untilBlockedBy } from "../../test/lock-support";
import { createProject } from "../../test/project-team-support";
import { invitation, organization, project, user } from "../db/schema";

const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const EMAILS_DIR = join(__dirname, "../../coverage/emails");

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	bruno: { name: "Bruno Costa", seat: "assistant" },
});

let auroraId: string;
let lagoSulId: string;

function sha256(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

function dayAndMonthInSaoPaulo(moment: Date): string {
	const local = new Date(moment.getTime() - SAO_PAULO_OFFSET_MS);
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${pad(local.getUTCDate())}/${pad(local.getUTCMonth() + 1)}`;
}

async function pendingFor(email: string) {
	return world.db
		.select({ id: invitation.id, sendCount: invitation.sendCount })
		.from(invitation)
		.where(and(eq(invitation.email, email), eq(invitation.status, "pending")));
}

beforeAll(async () => {
	await world.db
		.update(organization)
		.set({ name: "Construtora Horizonte" })
		.where(eq(organization.id, world.organizationId));
	auroraId = await createProject(world.people.ana);
	lagoSulId = await createProject(world.people.ana);
	await world.db
		.update(project)
		.set({ name: "Edifício Lago Sul" })
		.where(eq(project.id, lagoSulId));
});

describe("POST /api/invitations", () => {
	test("a new e-mail gets one invitation whose e-mail link hashes to the stored token_hash, keyed by its first send", async () => {
		const email = newEmail();

		const result = await invite(world.people.ana, email, "manager", [
			auroraId,
			lagoSulId,
		]);

		expect(result).toEqual({
			email,
			outcome: "invited",
			invitationId: expect.any(String) as string,
			sent: true,
		});
		const [message, ...others] = mailTo(world, email);
		expect(others).toEqual([]);
		const row = await invitationRow(world.db, result.invitationId!);
		expect(row.tokenHash).toBe(sha256(tokenIn(message!)));
		expect(message!.idempotencyKey).toBe(`invitation/${row.id}/1`);
		expect(row).toMatchObject({ sendCount: 1, status: "pending" });
		expect(row.sentAt).not.toBeNull();
		expect(row.expiresAt.getTime() - row.sendStartedAt.getTime()).toBe(
			SEVEN_DAYS_MS,
		);

		mkdirSync(EMAILS_DIR, { recursive: true });
		writeFileSync(join(EMAILS_DIR, "invitation.html"), message!.html);
	});

	test("the e-mail names who invited, the organization, the role, the projects and the day the link stops working", async () => {
		const email = newEmail();

		const { invitationId } = await invite(world.people.ana, email, "manager", [
			auroraId,
			lagoSulId,
		]);

		const [message] = mailTo(world, email);
		const { expiresAt } = await invitationRow(world.db, invitationId!);
		const link = `${world.appUrl.replace(/\/+$/, "")}/invite/${tokenIn(message!)}`;
		expect(message!.subject).toBe(
			"Ana Lima convidou você para a Construtora Horizonte",
		);
		expect(message!.text).toBe(
			[
				"Ana Lima convidou você para trabalhar no BluPrint.",
				"Construtora: Construtora Horizonte\nPapel: Gerente\nObras: Edifício Lago Sul, Residencial Aurora",
				`Aceitar convite: ${link}`,
				`Vale até ${dayAndMonthInSaoPaulo(expiresAt)}.\nO link funciona uma vez.\nSe não esperava este convite, ignore este e-mail.`,
			].join("\n\n"),
		);
		expect(message!.html).toContain(`href="${link}"`);
		expect(message!.html).toContain(">AL</td>");
		expect(message!.html).toContain(">Construtora Horizonte</td>");
		expect(message!.html).toContain(">Convite para a equipe</td>");
		expect(message!.html).toContain(
			`src="${world.appUrl.replace(/\/+$/, "")}/brand/email-band.jpg"`,
		);
	});

	test("an admin invitation says every project, and a general one with no project leaves the projects line out", async () => {
		const admin = newEmail();
		const general = newEmail();

		await invite(world.people.ana, admin, "admin", [auroraId]);
		await invite(world.people.ana, general, "assistant");

		expect(mailTo(world, admin)[0]!.text).toContain(
			"Papel: Admin\nObras: Todas as obras",
		);
		expect(mailTo(world, general)[0]!.text).toContain(
			"Construtora: Construtora Horizonte\nPapel: Assistente\n\nAceitar convite",
		);
	});

	test("the e-mail is stored trimmed and lowercased", async () => {
		const email = newEmail();

		const result = await invite(
			world.people.ana,
			`  ${email.toUpperCase()} `,
			"assistant",
			[auroraId],
		);

		expect(result.email).toBe(email);
		expect((await invitationRow(world.db, result.invitationId!)).email).toBe(
			email,
		);
	});

	test("an e-mail already in the organization answers already_member, creating and sending nothing", async () => {
		const found = await world.db.query.user.findFirst({
			where: eq(user.id, world.people.bruno.userId),
		});
		const email = found!.email.toLowerCase();

		const result = await invite(
			world.people.ana,
			` ${email.toUpperCase()}`,
			"manager",
			[auroraId],
		);

		expect(result).toEqual({
			email,
			outcome: "already_member",
			invitationId: null,
			sent: false,
		});
		expect(await pendingFor(email)).toEqual([]);
		expect(mailTo(world, email)).toEqual([]);
	});

	test("thirty invitations go out one by one in the request's order, each keyed by its own invitation, and a thirty-first refuses the request", async () => {
		const emails = Array.from({ length: 30 }, () => newEmail());

		const res = await inviteRequest(world.people.ana, {
			invitations: emails.map((email) => ({ email, role: "assistant" })),
			projectIds: [auroraId],
		});

		expect(res.status).toBe(200);
		const { results } = createInvitationsResultSchema.parse(res.body);
		expect(results.map(({ outcome, sent }) => [outcome, sent])).toEqual(
			emails.map(() => ["invited", true]),
		);
		expect(
			world.mail.sent.map(({ to, idempotencyKey }) => [to, idempotencyKey]),
		).toEqual(
			results.map(({ email, invitationId }) => [
				email,
				`invitation/${invitationId}/1`,
			]),
		);

		world.mail.clear();
		const tooMany = await inviteRequest(world.people.ana, {
			invitations: [...emails, newEmail()].map((email) => ({
				email,
				role: "assistant",
			})),
			projectIds: [auroraId],
		});
		expectProblem(tooMany, 400, "VALIDATION_FAILED");
		expect(world.mail.sent).toEqual([]);
	});

	test.each([
		["an invalid e-mail", (valid: string) => [valid, "maria@obra"]],
		[
			"the same e-mail twice in different case",
			(valid: string) => [valid, ` ${valid.toUpperCase()}`],
		],
		["no e-mail", () => []],
	])(
		"%s answers 400 VALIDATION_FAILED and saves nothing",
		async (_, emailsFor) => {
			const valid = newEmail();

			const res = await world.people.ana.agent.post(INVITATIONS).send({
				invitations: emailsFor(valid).map((email) => ({
					email,
					role: "assistant",
				})),
				projectIds: [auroraId],
			});

			expectProblem(res, 400, "VALIDATION_FAILED");
			expect(await pendingFor(valid)).toEqual([]);
			expect(world.mail.sent).toEqual([]);
		},
	);

	test("an e-mail the provider refuses leaves its invitation saved as not sent, and the rest of the request goes out", async () => {
		const [refused, second, third] = [newEmail(), newEmail(), newEmail()];
		world.mail.failNext("rejected");

		const res = await inviteRequest(world.people.ana, {
			invitations: [refused, second, third].map((email) => ({
				email,
				role: "assistant",
			})),
			projectIds: [auroraId],
		});

		const { results } = createInvitationsResultSchema.parse(res.body);
		expect(results.map(({ sent }) => sent)).toEqual([false, true, true]);
		expect(
			(await invitationRow(world.db, results[0]!.invitationId!)).sentAt,
		).toBeNull();
		expect(world.mail.sent.map(({ to }) => to)).toEqual([second, third]);
	});

	test("once the provider is unavailable, the rest of the request is saved as not sent and no other e-mail is attempted", async () => {
		const emails = [newEmail(), newEmail(), newEmail()];
		world.mail.failNext("unavailable");

		const res = await inviteRequest(world.people.ana, {
			invitations: emails.map((email) => ({ email, role: "assistant" })),
			projectIds: [auroraId],
		});

		const { results } = createInvitationsResultSchema.parse(res.body);
		expect(results.map(({ outcome, sent }) => [outcome, sent])).toEqual(
			emails.map(() => ["invited", false]),
		);
		for (const { invitationId } of results) {
			expect((await invitationRow(world.db, invitationId!)).sentAt).toBeNull();
		}
		expect(world.mail.sent).toEqual([]);
	});

	test("two requests for the same e-mail racing to create it leave one pending invitation: one answers merged, and the later e-mail's link is the one stored", async () => {
		const email = newEmail();
		const requests: ReturnType<typeof invite>[] = [];

		const holding = world.db.transaction(async (tx) => {
			await tx.insert(invitation).values({
				organizationId: world.organizationId,
				email,
				role: "assistant",
				invitedBy: world.people.ana.userId,
				tokenHash: sha256(email),
				expiresAt: new Date(Date.now() + SEVEN_DAYS_MS),
				status: "pending",
				sendStartedAt: new Date(),
			});
			const holder = await holderPid(tx);
			requests.push(
				invite(world.people.ana, email, "assistant", [auroraId]),
				invite(world.people.ana, email, "assistant", [lagoSulId]),
			);
			await untilBlockedBy(world.db, holder, 2);
			tx.rollback();
		});
		await expect(holding).rejects.toThrow(TransactionRollbackError);
		const answers = await Promise.all(requests);

		expect(answers.map(({ outcome }) => outcome).sort()).toEqual([
			"invited",
			"merged",
		]);
		const [pending, ...others] = await pendingFor(email);
		expect(others).toEqual([]);
		const id = pending!.id;
		expect(answers.map(({ invitationId }) => invitationId)).toEqual([id, id]);
		expect(pending!.sendCount).toBe(2);
		const later = mailTo(world, email).find(
			({ idempotencyKey }) => idempotencyKey === `invitation/${id}/2`,
		);
		expect((await invitationRow(world.db, id)).tokenHash).toBe(
			sha256(tokenIn(later!)),
		);
	});
});
