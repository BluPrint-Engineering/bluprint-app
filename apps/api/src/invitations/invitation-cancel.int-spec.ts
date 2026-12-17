import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import {
	act,
	actOk,
	invitationRow,
	invite,
	listOf,
	mailTo,
	newEmail,
	ORGANIZATION_INVITATIONS,
	projectInvitationsPath,
	projectRowsOf,
	tokenIn,
	useInvitationWorld,
} from "../../test/invitations-support";
import { expectProblem } from "../../test/people-support";
import {
	createProject,
	deliverProject,
	link,
} from "../../test/project-team-support";
import { invitation, project } from "../db/schema";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	dora: { name: "Dora Alves", seat: "manager" },
});

let aurora: string;
let lagoSul: string;

beforeAll(async () => {
	const { ana, carla, dora } = world.people;
	aurora = await createProject(ana);
	lagoSul = await createProject(ana);
	await world.db
		.update(project)
		.set({ name: "Edifício Lago Sul" })
		.where(eq(project.id, lagoSul));
	await link(world.db, aurora, [[carla, "manager"]]);
	await link(world.db, lagoSul, [[dora, "manager"]]);
});

describe("POST /api/invitations/:id/cancel", () => {
	test("a manager cancelling the last project of an invitation with no standalone mark cancels it, and both lists drop it", async () => {
		const { invitationId } = await invite(
			world.people.carla,
			newEmail(),
			"assistant",
			[aurora],
		);
		const id = invitationId!;

		const after = await actOk(world.people.carla, id, "cancel");

		expect(after.status).toBe("cancelled");
		expect((await invitationRow(world.db, id)).cancelledBy).toBe(
			world.people.carla.userId,
		);
		const listed = [
			...(await listOf(world.people.ana, ORGANIZATION_INVITATIONS)),
			...(await listOf(world.people.carla, projectInvitationsPath(aurora))),
		];
		expect(listed.map(({ id }) => id)).not.toContain(id);
	});

	test("the admin cancelling marks the invitation cancelled by them, with every project it kept", async () => {
		const { invitationId } = await invite(
			world.people.carla,
			newEmail(),
			"assistant",
			[aurora],
		);

		const after = await actOk(world.people.ana, invitationId!, "cancel");

		expect(after).toMatchObject({
			status: "cancelled",
			projects: [{ projectId: aurora, role: "assistant" }],
		});
		expect((await invitationRow(world.db, invitationId!)).cancelledBy).toBe(
			world.people.ana.userId,
		);
	});

	test("cancelling an invitation already cancelled answers 409 INVITATION_NOT_PENDING", async () => {
		const { invitationId } = await invite(
			world.people.ana,
			newEmail(),
			"assistant",
		);
		await actOk(world.people.ana, invitationId!, "cancel");

		expectProblem(
			await act(world.people.ana, invitationId!, "cancel"),
			409,
			"INVITATION_NOT_PENDING",
		);
	});
});

describe("POST /api/invitations/:id/undo-cancel", () => {
	test("a manager cancels their project and undoes it: the project comes back with the same link and expiry", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		await invite(world.people.dora, email, "assistant", [lagoSul]);
		const id = invitationId!;
		const token = tokenIn(mailTo(world, email).at(-1)!);
		const before = await invitationRow(world.db, id);
		await actOk(world.people.carla, id, "cancel");

		const after = await actOk(world.people.carla, id, "undo-cancel");

		expect(after.status).toBe("pending");
		expect(after.projects.map(({ projectId }) => projectId).sort()).toEqual(
			[aurora, lagoSul].sort(),
		);
		const row = await invitationRow(world.db, id);
		expect(row.tokenHash).toBe(
			createHash("sha256").update(token).digest("hex"),
		);
		expect(row.expiresAt).toEqual(before.expiresAt);
	});

	test("a manager whose cancel cancelled the invitation undoes it, and the invitation is pending again with the same link", async () => {
		const { invitationId } = await invite(
			world.people.carla,
			newEmail(),
			"assistant",
			[aurora],
		);
		const id = invitationId!;
		const before = await invitationRow(world.db, id);
		await actOk(world.people.carla, id, "cancel");

		const after = await actOk(world.people.carla, id, "undo-cancel");

		expect(after).toMatchObject({
			status: "pending",
			projects: [{ projectId: aurora }],
		});
		expect(await invitationRow(world.db, id)).toMatchObject({
			status: "pending",
			cancelledBy: null,
			tokenHash: before.tokenHash,
			expiresAt: before.expiresAt,
		});
		expect((await projectRowsOf(world.db, id))[0]!.cancelledAt).toBeNull();
	});

	test("the admin cancels the whole invitation, and a manager who had cancelled their own project there answers 409 INVITATION_NOT_CANCELLED", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		await invite(world.people.dora, email, "assistant", [lagoSul]);
		await actOk(world.people.carla, invitationId!, "cancel");
		await actOk(world.people.ana, invitationId!, "cancel");

		expectProblem(
			await act(world.people.carla, invitationId!, "undo-cancel"),
			409,
			"INVITATION_NOT_CANCELLED",
		);
		expect((await invitationRow(world.db, invitationId!)).status).toBe(
			"cancelled",
		);
	});

	test("undoing when nothing on the invitation was cancelled by the caller answers 409 INVITATION_NOT_CANCELLED", async () => {
		const { invitationId } = await invite(
			world.people.carla,
			newEmail(),
			"assistant",
			[aurora],
		);

		expectProblem(
			await act(world.people.carla, invitationId!, "undo-cancel"),
			409,
			"INVITATION_NOT_CANCELLED",
		);
	});

	test("undoing while another invitation for the same e-mail is pending answers 409 INVITATION_ALREADY_PENDING", async () => {
		const email = newEmail();
		const { invitationId } = await invite(
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		await actOk(world.people.carla, invitationId!, "cancel");
		const other = await invite(world.people.dora, email, "assistant", [
			lagoSul,
		]);
		expect(other.invitationId).not.toBe(invitationId);

		expectProblem(
			await act(world.people.carla, invitationId!, "undo-cancel"),
			409,
			"INVITATION_ALREADY_PENDING",
		);
		expect((await invitationRow(world.db, invitationId!)).status).toBe(
			"cancelled",
		);
	});
});

describe("the lists of pending invitations", () => {
	test("a project's list holds only invitations with that project, each showing only it, while admin and general ones show only in the organization's", async () => {
		const both = await invite(world.people.ana, newEmail(), "manager", [
			aurora,
			lagoSul,
		]);
		const admin = await invite(world.people.ana, newEmail(), "admin");
		const general = await invite(world.people.ana, newEmail(), "assistant");

		const onAurora = await listOf(
			world.people.ana,
			projectInvitationsPath(aurora),
		);
		const onLagoSul = await listOf(
			world.people.ana,
			projectInvitationsPath(lagoSul),
		);
		const inOrganization = await listOf(
			world.people.ana,
			ORGANIZATION_INVITATIONS,
		);

		expect(
			[onAurora, onLagoSul].map(
				(listed) => listed.find(({ id }) => id === both.invitationId)?.projects,
			),
		).toEqual([
			[{ projectId: aurora, name: "Residencial Aurora", role: "manager" }],
			[{ projectId: lagoSul, name: "Edifício Lago Sul", role: "manager" }],
		]);
		expect(onAurora.map(({ id }) => id)).not.toContain(admin.invitationId);
		expect(onAurora.map(({ id }) => id)).not.toContain(general.invitationId);
		expect(
			inOrganization
				.filter(({ id }) =>
					[both, admin, general].some(
						({ invitationId }) => invitationId === id,
					),
				)
				.map(({ role, projects }) => [role, projects.length])
				.sort(),
		).toEqual([
			["admin", 0],
			["assistant", 0],
			["manager", 2],
		]);
	});

	test("an expired invitation and one whose e-mail did not go out stay listed as pending", async () => {
		const expired = await invite(world.people.ana, newEmail(), "assistant", [
			aurora,
		]);
		await world.db
			.update(invitation)
			.set({ expiresAt: sql`now() - interval '1 day'` })
			.where(eq(invitation.id, expired.invitationId!));
		world.mail.failNext("unavailable");
		const notSent = await invite(world.people.ana, newEmail(), "assistant", [
			aurora,
		]);

		const listed = await listOf(
			world.people.carla,
			projectInvitationsPath(aurora),
		);

		expect(
			listed
				.filter(
					({ id }) =>
						id === expired.invitationId || id === notSent.invitationId,
				)
				.map(({ id, status, sent }) => [
					id === expired.invitationId,
					status,
					sent,
				])
				.sort(),
		).toEqual([
			[false, "pending", false],
			[true, "pending", true],
		]);
	});
});

describe("GET /api/projects/:id/invitations on a delivered project", () => {
	test("answers an empty list even with a pending invitation on it", async () => {
		const delivered = await createProject(world.people.ana);
		const { invitationId } = await invite(
			world.people.ana,
			newEmail(),
			"assistant",
			[delivered],
		);
		await deliverProject(world.people.ana, delivered);

		expect(
			await listOf(world.people.ana, projectInvitationsPath(delivered)),
		).toEqual([]);
		expect(
			(await listOf(world.people.ana, ORGANIZATION_INVITATIONS)).map(
				({ id }) => id,
			),
		).toContain(invitationId);
	});
});
