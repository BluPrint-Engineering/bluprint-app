import {
	putProfilePhoto,
	removeProfilePhoto,
} from "../../../test/profile-photo-support";
import { bytesBehind } from "../../../test/files-support";
import {
	PROFILE_PHOTO_FIXTURES,
	profilePhotoBytes,
} from "../../../test/fixtures/files-fixtures";
import { randomBytes } from "node:crypto";
import { Server } from "node:http";
import { eq, sql } from "drizzle-orm";
import request from "supertest";
import {
	accountsWith,
	inviteeAccount,
	LOOKUP,
	lookupOk,
	myInvitations,
	namedProject,
	sendInvitation,
	signUpRequest,
} from "../../../test/invitation-acceptance-support";
import {
	actOk,
	backdateSend,
	invitationRow,
	mailTo,
	newEmail,
	tokenIn,
	useInvitationWorld,
} from "../../../test/invitations-support";
import { expectProblem } from "../../../test/people-support";
import { link } from "../../../test/project-team-support";
import { invitation } from "../../db/schema";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	rafael: { name: "Rafael Souza", seat: "manager" },
	otavio: { name: "Otávio Prado", seat: "outsider" },
});

let server: Server;
let aurora: string;
let jardins: string;

const closed = { invitedByImage: null, invitation: null, viewer: null };

beforeAll(async () => {
	server = world.app.getHttpServer() as Server;
	aurora = await namedProject(world.people.ana, "Residencial Aurora");
	jardins = await namedProject(world.people.ana, "Edifício Jardins");
	await link(world.db, aurora, [[world.people.carla, "manager"]]);
	await link(world.db, jardins, [[world.people.rafael, "manager"]]);
});

test("#589: a public invitation returns a signed photo and my invitations return its address", async () => {
	const { ana } = world.people;
	const image = await putProfilePhoto(ana, "Ana Lima");
	try {
		const email = newEmail();
		const invitee = await inviteeAccount(world, "Maria Souza", email);
		const { token } = await sendInvitation(world, ana, email, "assistant", [
			aurora,
		]);
		const read = await lookupOk(server, token);
		expect(read.invitedByImage).not.toBeNull();
		expect(await bytesBehind(read.invitedByImage!)).toEqual(
			profilePhotoBytes(PROFILE_PHOTO_FIXTURES.square512.name),
		);
		const listed = await myInvitations(invitee);
		expect(
			listed.find((item) => item.invitedBy === "Ana Lima")?.invitedByImage,
		).toBe(image);
		await removeProfilePhoto(ana, "Ana Lima");
		expect((await lookupOk(server, token)).invitedByImage).toBeNull();
		expect(
			(await myInvitations(invitee)).find(
				(item) => item.invitedBy === "Ana Lima",
			)?.invitedByImage,
		).toBeNull();
	} finally {
		await removeProfilePhoto(ana, "Ana Lima");
	}
});

describe("POST /api/invitations/lookup reads the link's state", () => {
	test("an open link opened signed out shows the invitation, who sent it and an anonymous viewer, and opening it twice spends nothing", async () => {
		const email = newEmail();
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora, jardins],
		);
		const { expiresAt } = await invitationRow(world.db, id);

		await lookupOk(server, token);
		const read = await lookupOk(server, token);

		expect(read).toEqual({
			state: "open",
			invitedBy: "Ana Lima",
			invitedByImage: null,
			invitation: {
				id,
				email,
				organizationName: "Ana Lima",
				role: "assistant",
				projects: [
					{ name: "Edifício Jardins", role: "assistant" },
					{ name: "Residencial Aurora", role: "assistant" },
				],
				expiresAt: expiresAt.toISOString(),
				hasAccount: false,
			},
			viewer: "anonymous",
		});
		expect((await invitationRow(world.db, id)).status).toBe("pending");
	});

	test("an admin invitation lists no project, even one merged over a manager's invitation with a project", async () => {
		const email = newEmail();
		await sendInvitation(world, world.people.carla, email, "assistant", [
			aurora,
		]);
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"admin",
		);

		const read = await lookupOk(server, token);

		expect(read.invitation).toMatchObject({ role: "admin", projects: [] });
	});

	test("a link past its 7 days reads expired and still names who sent it", async () => {
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			newEmail(),
			"assistant",
			[aurora],
		);
		await world.db
			.update(invitation)
			.set({ expiresAt: sql`now() - interval '1 second'` })
			.where(eq(invitation.id, id));

		expect(await lookupOk(server, token)).toEqual({
			state: "expired",
			invitedBy: "Ana Lima",
			...closed,
		});
	});

	test("an unknown link reads expired with no inviter", async () => {
		const token = randomBytes(32).toString("base64url");

		expect(await lookupOk(server, token)).toEqual({
			state: "expired",
			invitedBy: null,
			...closed,
		});
	});

	test("the link a Resend replaced reads expired, and the new one open", async () => {
		const email = newEmail();
		const { id, token: oldToken } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		await backdateSend(world.db, id);
		await actOk(world.people.ana, id, "resend");
		const newToken = tokenIn(mailTo(world, email).at(-1)!);

		expect(await lookupOk(server, oldToken)).toEqual({
			state: "expired",
			invitedBy: null,
			...closed,
		});
		expect((await lookupOk(server, newToken)).state).toBe("open");
	});

	test("an accepted invitation reads used", async () => {
		const email = newEmail();
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		expect((await signUpRequest(server, { token })).status).toBe(204);
		await world.removeAfterAll((await accountsWith(world.db, email))[0]!.id);

		expect(await lookupOk(server, token)).toEqual({
			state: "used",
			invitedBy: "Ana Lima",
			...closed,
		});
	});

	test("a declined invitation reads cancelled", async () => {
		const email = newEmail();
		const invitee = await inviteeAccount(world, "Bia Nunes", email);
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		expect(
			(await invitee.agent.post(`/api/invitations/${id}/decline`)).status,
		).toBe(204);

		expect(await lookupOk(server, token)).toEqual({
			state: "cancelled",
			invitedBy: "Ana Lima",
			...closed,
		});
	});

	test("a cancelled invitation reads cancelled", async () => {
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			newEmail(),
			"assistant",
			[aurora],
		);
		await actOk(world.people.ana, id, "cancel");

		expect(await lookupOk(server, token)).toEqual({
			state: "cancelled",
			invitedBy: "Ana Lima",
			...closed,
		});
	});

	test("an empty token answers 400 VALIDATION_FAILED", async () => {
		expectProblem(
			await request(server).post(LOOKUP).send({ token: "" }),
			400,
			"VALIDATION_FAILED",
		);
	});
});

describe("who sent an invitation joined by two managers", () => {
	test("is the manager who joined last, in the lookup and in the invitee's list", async () => {
		const email = newEmail();
		await sendInvitation(world, world.people.carla, email, "assistant", [
			aurora,
		]);
		const { token } = await sendInvitation(
			world,
			world.people.rafael,
			email,
			"assistant",
			[jardins],
		);
		const invitee = await inviteeAccount(world, "Bia Nunes", email);

		const read = await lookupOk(server, token);
		const [listed] = await myInvitations(invitee);

		expect(read.invitedBy).toBe("Rafael Souza");
		expect(read.invitation?.projects).toEqual([
			{ name: "Edifício Jardins", role: "assistant" },
			{ name: "Residencial Aurora", role: "assistant" },
		]);
		expect(listed?.invitedBy).toBe("Rafael Souza");
	});
});

describe("the viewer of an open link", () => {
	test("a session with the invited e-mail and no organization is the invitee, and the account shows as existing", async () => {
		const email = newEmail();
		const invitee = await inviteeAccount(world, "Bia Nunes", email);
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);

		const read = await lookupOk(invitee, token);

		expect(read.viewer).toBe("invitee");
		expect(read.invitation?.hasAccount).toBe(true);
	});

	test("a session with another e-mail is other_email", async () => {
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			newEmail(),
			"assistant",
			[aurora],
		);

		expect((await lookupOk(world.people.carla, token)).viewer).toBe(
			"other_email",
		);
	});

	test("a session with the invited e-mail that already has an organization is other_organization", async () => {
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			world.people.otavio.email,
			"assistant",
			[aurora],
		);

		expect((await lookupOk(world.people.otavio, token)).viewer).toBe(
			"other_organization",
		);
	});
});
