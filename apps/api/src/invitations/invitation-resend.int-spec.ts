import { createHash } from "node:crypto";
import { problemDetailsSchema } from "@bluprint/shared";
import { eq, sql } from "drizzle-orm";
import {
	act,
	actOk,
	backdateSend,
	invitationRow,
	invite,
	listOf,
	mailTo,
	newEmail,
	ORGANIZATION_INVITATIONS,
	tokenIn,
	useInvitationWorld,
} from "../../test/invitations-support";
import { expectProblem } from "../../test/people-support";
import { createProject, link } from "../../test/project-team-support";
import { invitation } from "../db/schema";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
});

let aurora: string;

function sha256(token: string): string {
	return createHash("sha256").update(token).digest("hex");
}

async function sentFlagOf(id: string): Promise<boolean | undefined> {
	const listed = await listOf(world.people.ana, ORGANIZATION_INVITATIONS);
	return listed.find((found) => found.id === id)?.sent;
}

async function notSentInvitation(email: string): Promise<string> {
	world.mail.failNext("unavailable");
	const { invitationId, sent } = await invite(
		world.people.ana,
		email,
		"assistant",
		[aurora],
	);
	expect(sent).toBe(false);
	return invitationId!;
}

beforeAll(async () => {
	aurora = await createProject(world.people.ana);
	await link(world.db, aurora, [[world.people.carla, "manager"]]);
});

describe("POST /api/invitations/:id/resend", () => {
	test("a resend kills the old link, renews the expiry, keys the new send and keeps the inviter's name on the e-mail", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		const id = invitationId!;
		const oldToken = tokenIn(mailTo(world, email)[0]!);
		await backdateSend(world.db, id);

		const resent = await actOk(world.people.ana, id, "resend");

		const [, message] = mailTo(world, email);
		const row = await invitationRow(world.db, id);
		expect(row.tokenHash).not.toBe(sha256(oldToken));
		expect(row.tokenHash).toBe(sha256(tokenIn(message!)));
		expect(row.expiresAt.getTime() - row.sendStartedAt.getTime()).toBe(
			SEVEN_DAYS_MS,
		);
		expect(Date.now() - row.sendStartedAt.getTime()).toBeLessThan(60_000);
		expect(message!.idempotencyKey).toBe(`invitation/${id}/2`);
		expect(message!.subject).toMatch(/^Carla Mendes convidou você/);
		expect(row.invitedBy).toBe(world.people.carla.userId);
		expect(resent).toMatchObject({
			id,
			status: "pending",
			sent: true,
			expiresAt: row.expiresAt.toISOString(),
		});
	});

	test("a second resend within a minute answers 429 INVITATION_RESEND_TOO_SOON with the seconds left, and sends nothing", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		await backdateSend(world.db, invitationId!);
		await actOk(world.people.ana, invitationId!, "resend");
		world.mail.clear();

		const res = await act(world.people.ana, invitationId!, "resend");

		expectProblem(res, 429, "INVITATION_RESEND_TOO_SOON");
		const { retryAfterSeconds } = problemDetailsSchema.parse(res.body);
		expect(retryAfterSeconds).toBeGreaterThanOrEqual(55);
		expect(retryAfterSeconds).toBeLessThanOrEqual(60);
		expect(world.mail.sent).toEqual([]);
	});

	test("the minute counts from the last send even when its e-mail did not go out", async () => {
		const id = await notSentInvitation(newEmail());

		expectProblem(
			await act(world.people.ana, id, "resend"),
			429,
			"INVITATION_RESEND_TOO_SOON",
		);
	});

	test.each(["rejected", "unavailable"] as const)(
		"a resend whose e-mail fails as %s answers 503 EMAIL_NOT_SENT, kills the old link and lists the invitation as not sent",
		async (reason) => {
			const email = newEmail();
			const { invitationId } = await invite(
				world.people.ana,
				email,
				"assistant",
				[aurora],
			);
			const id = invitationId!;
			const oldToken = tokenIn(mailTo(world, email)[0]!);
			await backdateSend(world.db, id);
			world.mail.failNext(reason);

			const res = await act(world.people.ana, id, "resend");

			expectProblem(res, 503, "EMAIL_NOT_SENT");
			const row = await invitationRow(world.db, id);
			expect(row.tokenHash).not.toBe(sha256(oldToken));
			expect(row).toMatchObject({ sendCount: 2, sentAt: null });
			expect(await sentFlagOf(id)).toBe(false);
		},
	);

	test("an invitation that was not sent goes out on a resend a minute later, and its sent flag turns true", async () => {
		const email = newEmail();
		const id = await notSentInvitation(email);
		expect(await sentFlagOf(id)).toBe(false);
		await backdateSend(world.db, id);

		const resent = await actOk(world.people.ana, id, "resend");

		expect(resent.sent).toBe(true);
		expect(mailTo(world, email)).toHaveLength(1);
		expect(await sentFlagOf(id)).toBe(true);
	});

	test("an expired invitation can be resent, and gets seven days again", async () => {
		const { invitationId } = await invite(
			world.people.ana,
			newEmail(),
			"assistant",
			[aurora],
		);
		const id = invitationId!;
		await world.db
			.update(invitation)
			.set({
				expiresAt: sql`now() - interval '1 day'`,
				sendStartedAt: sql`now() - interval '8 days'`,
			})
			.where(eq(invitation.id, id));
		expect(await sentFlagOf(id)).toBe(true);

		await actOk(world.people.ana, id, "resend");

		expect(
			(await invitationRow(world.db, id)).expiresAt.getTime(),
		).toBeGreaterThan(Date.now() + SEVEN_DAYS_MS - 60_000);
	});

	test("two resends at once answer 200 and 429, and only one e-mail goes out", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		await backdateSend(world.db, invitationId!);
		world.mail.clear();

		const answers = await Promise.all([
			act(world.people.ana, invitationId!, "resend"),
			act(world.people.ana, invitationId!, "resend"),
		]);

		expect(answers.map(({ status }) => status).sort()).toEqual([200, 429]);
		expect(mailTo(world, email)).toHaveLength(1);
		expect((await invitationRow(world.db, invitationId!)).sendCount).toBe(2);
	});

	test("resending a cancelled invitation answers 409 INVITATION_NOT_PENDING", async () => {
		const { invitationId } = await invite(
			world.people.ana,
			newEmail(),
			"assistant",
		);
		await actOk(world.people.ana, invitationId!, "cancel");
		await backdateSend(world.db, invitationId!);

		expectProblem(
			await act(world.people.ana, invitationId!, "resend"),
			409,
			"INVITATION_NOT_PENDING",
		);
	});
});
