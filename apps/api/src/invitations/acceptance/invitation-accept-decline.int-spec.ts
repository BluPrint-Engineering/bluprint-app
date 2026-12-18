import {
	ALREADY_IN_ORGANIZATION,
	INVITATION_NOT_FOUND,
	INVITATION_NOT_OPEN,
} from "@bluprint/shared";
import { eq, sql } from "drizzle-orm";
import type { Person } from "../../../test/auth-support";
import {
	inviteeAccount,
	membershipsOf,
	myInvitations,
	namedProject,
	projectLinksOf,
	sendInvitation,
} from "../../../test/invitation-acceptance-support";
import {
	actOk,
	invitationRow,
	newEmail,
	useInvitationWorld,
} from "../../../test/invitations-support";
import { expectProblem } from "../../../test/people-support";
import { link } from "../../../test/project-team-support";
import { invitation } from "../../db/schema";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	otavio: { name: "Otávio Prado", seat: "outsider" },
});

let aurora: string;

beforeAll(async () => {
	aurora = await namedProject(world.people.ana, "Residencial Aurora");
	await link(world.db, aurora, [[world.people.carla, "manager"]]);
});

function respond(person: Person, id: string, action: "accept" | "decline") {
	return person.agent.post(`/api/invitations/${id}/${action}`);
}

async function invitee(): Promise<{ person: Person; id: string }> {
	const email = newEmail();
	const person = await inviteeAccount(world, "Bia Nunes", email);
	const { id } = await sendInvitation(
		world,
		world.people.ana,
		email,
		"assistant",
		[aurora],
	);
	return { person, id };
}

describe("GET /api/me/invitations", () => {
	test("an account with no organization sees its open invitations only, with who sent each and its projects", async () => {
		const { person, id } = await invitee();
		const elsewhere = await sendInvitation(
			world,
			world.people.otavio,
			person.email,
			"manager",
		);
		await world.db
			.update(invitation)
			.set({ expiresAt: sql`now() - interval '1 second'` })
			.where(eq(invitation.id, elsewhere.id));
		const { expiresAt } = await invitationRow(world.db, id);

		expect(await myInvitations(person)).toEqual([
			{
				id,
				organizationName: "Ana Lima",
				invitedBy: "Ana Lima",
				invitedByImage: null,
				role: "assistant",
				projects: [{ name: "Residencial Aurora", role: "assistant" }],
				expiresAt: expiresAt.toISOString(),
			},
		]);
	});

	test("an account that already belongs to an organization gets an empty list", async () => {
		await sendInvitation(
			world,
			world.people.ana,
			world.people.otavio.email,
			"assistant",
			[aurora],
		);

		expect(await myInvitations(world.people.otavio)).toEqual([]);
	});
});

describe("POST /api/invitations/:id/accept", () => {
	test("joins the organization and the invitation's projects with their roles", async () => {
		const { person, id } = await invitee();

		expect((await respond(person, id, "accept")).status).toBe(204);

		expect(await membershipsOf(world.db, person.userId)).toEqual([
			{ organizationId: world.organizationId, role: "assistant" },
		]);
		expect(await projectLinksOf(world.db, person.userId)).toEqual([
			{ projectId: aurora, role: "assistant", addedBy: null },
		]);
		expect((await invitationRow(world.db, id)).status).toBe("accepted");
		expectProblem(
			await respond(person, id, "accept"),
			409,
			INVITATION_NOT_OPEN,
		);
	});

	test("an account that already has an organization answers 409 ALREADY_IN_ORGANIZATION and may still decline", async () => {
		const { id } = await sendInvitation(
			world,
			world.people.ana,
			world.people.otavio.email,
			"assistant",
			[aurora],
		);

		expectProblem(
			await respond(world.people.otavio, id, "accept"),
			409,
			ALREADY_IN_ORGANIZATION,
		);
		expect((await invitationRow(world.db, id)).status).toBe("pending");
		expect((await respond(world.people.otavio, id, "decline")).status).toBe(
			204,
		);
		expect((await invitationRow(world.db, id)).status).toBe("declined");
	});

	test("checks that the invitation is open before the organization", async () => {
		const { id } = await sendInvitation(
			world,
			world.people.ana,
			world.people.otavio.email,
			"assistant",
			[aurora],
		);
		await actOk(world.people.ana, id, "cancel");

		expectProblem(
			await respond(world.people.otavio, id, "accept"),
			409,
			INVITATION_NOT_OPEN,
		);
	});
});

describe("POST /api/invitations/:id/decline", () => {
	test("declines the invitation, empties the invitee's list and refuses a second use", async () => {
		const { person, id } = await invitee();

		expect((await respond(person, id, "decline")).status).toBe(204);

		expect((await invitationRow(world.db, id)).status).toBe("declined");
		expect(await myInvitations(person)).toEqual([]);
		expectProblem(
			await respond(person, id, "decline"),
			409,
			INVITATION_NOT_OPEN,
		);
	});
});

describe("an invitation to another e-mail", () => {
	test.each(["accept", "decline"] as const)(
		"answers 404 INVITATION_NOT_FOUND to %s and stays open",
		async (action) => {
			const { id } = await invitee();

			expectProblem(
				await respond(world.people.carla, id, action),
				404,
				INVITATION_NOT_FOUND,
			);
			expect((await invitationRow(world.db, id)).status).toBe("pending");
		},
	);
});
