import { randomUUID } from "node:crypto";
import type { DefaultRole } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { organizationOf } from "../../test/auth-support";
import {
	invitationRow,
	invite,
	inviteRequest,
	newEmail,
	projectRowsOf,
	useInvitationWorld,
} from "../../test/invitations-support";
import { expectProblem } from "../../test/people-support";
import {
	createProject,
	deliverProject,
	link,
} from "../../test/project-team-support";
import { invitation, organization } from "../db/schema";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	elisa: { name: "Elisa Rocha", seat: "assistant" },
	otto: { name: "Otto Prado", seat: "outsider" },
	nina: { name: "Nina Duarte", seat: "outsider" },
});

let managed: string;
let assisted: string;
let unlinked: string;
let delivered: string;
let elsewhere: string;

async function expectNothingFor(email: string): Promise<void> {
	const rows = await world.db
		.select({ id: invitation.id })
		.from(invitation)
		.where(eq(invitation.email, email));
	expect(rows).toEqual([]);
	expect(world.mail.sent).toEqual([]);
}

beforeAll(async () => {
	const { ana, carla, elisa, otto, nina } = world.people;
	[managed, assisted, unlinked, delivered] = [
		await createProject(ana),
		await createProject(ana),
		await createProject(ana),
		await createProject(ana),
	];
	elsewhere = await createProject(otto);
	await link(world.db, managed, [
		[carla, "manager"],
		[elisa, "assistant"],
	]);
	await link(world.db, assisted, [[carla, "assistant"]]);
	await link(world.db, delivered, [[carla, "manager"]]);
	await deliverProject(ana, delivered);
	await world.db
		.delete(organization)
		.where(eq(organization.id, await organizationOf(world.db, nina.userId)));
});

describe("POST /api/invitations: who invites whom", () => {
	test("the admin invites an admin, a manager and an assistant in one request, and the admin invitation holds no project", async () => {
		const emails = {
			admin: newEmail(),
			manager: newEmail(),
			assistant: newEmail(),
		};

		const res = await inviteRequest(world.people.ana, {
			invitations: (Object.keys(emails) as DefaultRole[]).map((role) => ({
				email: emails[role],
				role,
			})),
			projectIds: [managed],
		});

		expect(res.status).toBe(200);
		const ids = (
			res.body as { results: { invitationId: string }[] }
		).results.map(({ invitationId }) => invitationId);
		const [admin, manager, assistant] = await Promise.all(
			ids.map((id) => invitationRow(world.db, id)),
		);
		expect([admin!.role, manager!.role, assistant!.role]).toEqual([
			"admin",
			"manager",
			"assistant",
		]);
		expect(admin!.standalone).toBe(true);
		expect(await projectRowsOf(world.db, admin!.id)).toEqual([]);
		expect(await projectRowsOf(world.db, manager!.id)).toEqual([
			{
				projectId: managed,
				role: "manager",
				invitedBy: world.people.ana.userId,
				cancelledAt: null,
			},
		]);
	});

	test("the admin invites onto any project in progress, one nobody manages included", async () => {
		const { invitationId, outcome } = await invite(
			world.people.ana,
			newEmail(),
			"manager",
			[unlinked, assisted],
		);

		expect(outcome).toBe("invited");
		expect(
			(await projectRowsOf(world.db, invitationId!))
				.map(({ projectId }) => projectId)
				.sort(),
		).toEqual([unlinked, assisted].sort());
	});

	test("the admin sends a general invitation with no project, which is marked standalone", async () => {
		const { invitationId } = await invite(
			world.people.ana,
			newEmail(),
			"assistant",
		);

		expect((await invitationRow(world.db, invitationId!)).standalone).toBe(
			true,
		);
		expect(await projectRowsOf(world.db, invitationId!)).toEqual([]);
	});

	test("a manager invites an assistant onto a project they manage, as its owner", async () => {
		const { invitationId, outcome } = await invite(
			world.people.carla,
			newEmail(),
			"assistant",
			[managed],
		);

		expect(outcome).toBe("invited");
		const row = await invitationRow(world.db, invitationId!);
		expect(row).toMatchObject({
			role: "assistant",
			standalone: false,
			invitedBy: world.people.carla.userId,
		});
		expect(await projectRowsOf(world.db, invitationId!)).toEqual([
			{
				projectId: managed,
				role: "assistant",
				invitedBy: world.people.carla.userId,
				cancelledAt: null,
			},
		]);
	});

	test.each(["manager", "admin"] as const)(
		"a manager asking for the role %s answers 403 and saves nothing",
		async (role) => {
			const email = newEmail();

			const res = await inviteRequest(world.people.carla, {
				invitations: [{ email, role }],
				projectIds: [managed],
			});

			expectProblem(res, 403, "FORBIDDEN");
			await expectNothingFor(email);
		},
	);

	test("a manager asking for a project where they are an assistant answers 403 and saves nothing", async () => {
		const email = newEmail();

		const res = await inviteRequest(world.people.carla, {
			invitations: [{ email, role: "assistant" }],
			projectIds: [managed, assisted],
		});

		expectProblem(res, 403, "FORBIDDEN");
		await expectNothingFor(email);
	});

	test("a manager asking for no project answers 403 and saves nothing", async () => {
		const email = newEmail();

		const res = await inviteRequest(world.people.carla, {
			invitations: [{ email, role: "assistant" }],
		});

		expectProblem(res, 403, "FORBIDDEN");
		await expectNothingFor(email);
	});

	test("an assistant answers 403 and saves nothing", async () => {
		const email = newEmail();

		const res = await inviteRequest(world.people.elisa, {
			invitations: [{ email, role: "assistant" }],
			projectIds: [managed],
		});

		expectProblem(res, 403, "FORBIDDEN");
		await expectNothingFor(email);
	});

	test("an account with no organization answers 404 ORGANIZATION_NOT_FOUND", async () => {
		const res = await inviteRequest(world.people.nina, {
			invitations: [{ email: newEmail(), role: "assistant" }],
		});

		expectProblem(res, 404, "ORGANIZATION_NOT_FOUND");
	});
});

describe("POST /api/invitations: the projects of the request", () => {
	test.each([
		["the admin", "ana", "a project that does not exist", () => randomUUID()],
		["the admin", "ana", "another organization's project", () => elsewhere],
		[
			"a manager",
			"carla",
			"a project they have no membership on",
			() => unlinked,
		],
	] as const)(
		"%s asking for %s answers 404 PROJECT_NOT_FOUND and saves nothing",
		async (_, who, __, projectId) => {
			const email = newEmail();
			const missing = projectId();

			const res = await inviteRequest(world.people[who], {
				invitations: [{ email, role: "assistant" }],
				projectIds: [managed, missing],
			});

			expectProblem(res, 404, "PROJECT_NOT_FOUND");
			expect((res.body as { projectId: string }).projectId).toBe(missing);
			await expectNothingFor(email);
		},
	);

	test.each(["ana", "carla"] as const)(
		"a delivered project answers 409 PROJECT_DELIVERED to %s, and the other e-mails of the request are not saved either",
		async (who) => {
			const [first, second] = [newEmail(), newEmail()];

			const res = await inviteRequest(world.people[who], {
				invitations: [
					{ email: first, role: "assistant" },
					{ email: second, role: "assistant" },
				],
				projectIds: [managed, delivered],
			});

			expectProblem(res, 409, "PROJECT_DELIVERED");
			await expectNothingFor(first);
			await expectNothingFor(second);
		},
	);
});
