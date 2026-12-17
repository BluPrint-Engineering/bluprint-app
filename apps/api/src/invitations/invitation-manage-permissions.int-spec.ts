import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import {
	act,
	actOk,
	backdateSend,
	invite,
	listOf,
	newEmail,
	ORGANIZATION_INVITATIONS,
	projectInvitationsPath,
	useInvitationWorld,
} from "../../test/invitations-support";
import { expectProblem } from "../../test/people-support";
import { createProject, link } from "../../test/project-team-support";
import { invitation, organization, projectMember } from "../db/schema";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	bia: { name: "Bia Nunes", seat: "admin" },
	carla: { name: "Carla Mendes", seat: "manager" },
	dora: { name: "Dora Alves", seat: "manager" },
	elisa: { name: "Elisa Rocha", seat: "assistant" },
});

let carlaProject: string;
let doraProject: string;

async function invitedBy(
	who: "ana" | "carla" | "dora",
	projectIds: string[],
): Promise<string> {
	const role = who === "ana" ? "manager" : "assistant";
	const { invitationId } = await invite(
		world.people[who],
		newEmail(),
		role,
		projectIds,
	);
	return invitationId!;
}

beforeAll(async () => {
	const { carla, dora, elisa } = world.people;
	carlaProject = await createProject(world.people.ana);
	doraProject = await createProject(world.people.ana);
	await link(world.db, carlaProject, [
		[carla, "manager"],
		[dora, "assistant"],
		[elisa, "assistant"],
	]);
	await link(world.db, doraProject, [[dora, "manager"]]);
});

describe("resend and cancel", () => {
	test.each(["ana", "bia"] as const)(
		"the admin %s resends and cancels an invitation a manager sent",
		async (who) => {
			const id = await invitedBy("carla", [carlaProject]);
			await backdateSend(world.db, id);

			expect((await actOk(world.people[who], id, "resend")).sent).toBe(true);
			expect((await actOk(world.people[who], id, "cancel")).status).toBe(
				"cancelled",
			);
		},
	);

	test("a manager resends and cancels an invitation where they put a project", async () => {
		const id = await invitedBy("carla", [carlaProject]);
		await backdateSend(world.db, id);

		expect((await actOk(world.people.carla, id, "resend")).sent).toBe(true);
		expect((await actOk(world.people.carla, id, "cancel")).status).toBe(
			"cancelled",
		);
	});

	test.each(["resend", "cancel"] as const)(
		"a manager trying to %s an invitation another manager sent answers 403",
		async (action) => {
			const id = await invitedBy("dora", [doraProject]);
			await backdateSend(world.db, id);

			expectProblem(
				await act(world.people.carla, id, action),
				403,
				"FORBIDDEN",
			);
		},
	);

	test.each(["resend", "cancel"] as const)(
		"a manager trying to %s the admin's invitation on the project they manage answers 403",
		async (action) => {
			const id = await invitedBy("ana", [carlaProject]);
			await backdateSend(world.db, id);

			expectProblem(
				await act(world.people.carla, id, action),
				403,
				"FORBIDDEN",
			);
		},
	);

	test.each(["resend", "cancel", "undo-cancel"] as const)(
		"an assistant trying to %s answers 403",
		async (action) => {
			const id = await invitedBy("carla", [carlaProject]);
			await backdateSend(world.db, id);

			expectProblem(
				await act(world.people.elisa, id, action),
				403,
				"FORBIDDEN",
			);
		},
	);

	test("an invitation of another organization answers 404 INVITATION_NOT_FOUND, as one that does not exist", async () => {
		const [other] = await world.db
			.insert(organization)
			.values({ name: "Construtora Vizinha" })
			.returning();
		const [foreign] = await world.db
			.insert(invitation)
			.values({
				organizationId: other!.id,
				email: newEmail(),
				role: "assistant",
				standalone: true,
				invitedBy: world.people.ana.userId,
				tokenHash: randomUUID(),
				expiresAt: new Date(Date.now() + 86_400_000),
				status: "pending",
				sendStartedAt: new Date(Date.now() - 120_000),
			})
			.returning();

		try {
			for (const id of [foreign!.id, randomUUID()]) {
				expectProblem(
					await act(world.people.ana, id, "cancel"),
					404,
					"INVITATION_NOT_FOUND",
				);
			}
		} finally {
			await world.db.delete(organization).where(eq(organization.id, other!.id));
		}
	});
});

describe("a manager who stops managing a project", () => {
	test("stops managing its invitations, while the admin still can", async () => {
		const former = await createProject(world.people.ana);
		await link(world.db, former, [[world.people.carla, "manager"]]);
		const id = await invitedBy("carla", [former]);
		await world.db
			.update(projectMember)
			.set({ role: "assistant" })
			.where(eq(projectMember.projectId, former));

		expectProblem(
			await act(world.people.carla, id, "cancel"),
			403,
			"FORBIDDEN",
		);
		expect((await actOk(world.people.ana, id, "cancel")).status).toBe(
			"cancelled",
		);
	});
});

describe("undo a cancellation", () => {
	test("the admin undoes their own cancellation", async () => {
		const id = await invitedBy("carla", [carlaProject]);
		await actOk(world.people.ana, id, "cancel");

		expect((await actOk(world.people.ana, id, "undo-cancel")).status).toBe(
			"pending",
		);
	});

	test("another admin cannot undo it, answering 409 INVITATION_NOT_CANCELLED", async () => {
		const id = await invitedBy("carla", [carlaProject]);
		await actOk(world.people.ana, id, "cancel");

		expectProblem(
			await act(world.people.bia, id, "undo-cancel"),
			409,
			"INVITATION_NOT_CANCELLED",
		);
	});

	test("a manager undoes their own cancellation", async () => {
		const id = await invitedBy("carla", [carlaProject]);
		await actOk(world.people.carla, id, "cancel");

		expect((await actOk(world.people.carla, id, "undo-cancel")).status).toBe(
			"pending",
		);
	});

	test("another manager cannot undo it, answering 409 INVITATION_NOT_CANCELLED", async () => {
		const id = await invitedBy("carla", [carlaProject]);
		await actOk(world.people.carla, id, "cancel");

		expectProblem(
			await act(world.people.dora, id, "undo-cancel"),
			409,
			"INVITATION_NOT_CANCELLED",
		);
	});
});

describe("the lists of pending invitations", () => {
	test("the admin lists a project's invitations and manages every one of them", async () => {
		const mine = await invitedBy("ana", [carlaProject]);
		const carlas = await invitedBy("carla", [carlaProject]);

		const listed = await listOf(
			world.people.bia,
			projectInvitationsPath(carlaProject),
		);

		expect(
			listed
				.filter(({ id }) => id === mine || id === carlas)
				.map(({ canManage }) => canManage),
		).toEqual([true, true]);
	});

	test("a manager lists the invitations of the project they manage, managing only the ones they put the project on", async () => {
		const anas = await invitedBy("ana", [carlaProject]);
		const carlas = await invitedBy("carla", [carlaProject]);

		const listed = await listOf(
			world.people.carla,
			projectInvitationsPath(carlaProject),
		);

		const canManage = new Map(
			listed.map(({ id, canManage }) => [id, canManage]),
		);
		expect([canManage.get(anas), canManage.get(carlas)]).toEqual([false, true]);
	});

	test("a manager who is an assistant on the project answers 403 to its list", async () => {
		const res = await world.people.dora.agent.get(
			projectInvitationsPath(carlaProject),
		);

		expectProblem(res, 403, "FORBIDDEN");
	});

	test("an assistant answers 403 to the project list", async () => {
		const res = await world.people.elisa.agent.get(
			projectInvitationsPath(carlaProject),
		);

		expectProblem(res, 403, "FORBIDDEN");
	});

	test("the admin lists every pending invitation of the organization and manages all of them", async () => {
		const carlas = await invitedBy("carla", [carlaProject]);
		const doras = await invitedBy("dora", [doraProject]);

		const listed = await listOf(world.people.ana, ORGANIZATION_INVITATIONS);

		const canManage = new Map(
			listed.map(({ id, canManage }) => [id, canManage]),
		);
		expect([canManage.get(carlas), canManage.get(doras)]).toEqual([true, true]);
	});

	test.each(["carla", "elisa"] as const)(
		"%s, who is not an admin, answers 403 to the organization list",
		async (who) => {
			const res = await world.people[who].agent.get(ORGANIZATION_INVITATIONS);

			expectProblem(res, 403, "FORBIDDEN");
		},
	);
});
