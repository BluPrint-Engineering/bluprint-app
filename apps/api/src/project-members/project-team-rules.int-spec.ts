import { randomUUID } from "node:crypto";
import { problemDetailsSchema } from "@bluprint/shared";
import { and, eq, sql } from "drizzle-orm";
import { project, projectMember, projectUse } from "../db/schema";
import type { Person } from "../../test/auth-support";
import {
	createProject,
	deliverProject,
	link,
	membershipsOf,
	teamOf,
	teamPath,
	useTeamWorld,
} from "../../test/project-team-support";

const world = useTeamWorld({
	marina: { name: "Marina Teixeira", seat: "founder" },
	gustavo: { name: "Gustavo Lima", seat: "manager" },
	helena: { name: "Helena Duarte", seat: "assistant" },
	igor: { name: "Igor Batista", seat: "outsider" },
});

function expectProblem(
	res: { status: number; body: unknown },
	status: number,
	code: string,
) {
	expect(res.status).toBe(status);
	expect(problemDetailsSchema.parse(res.body).code).toBe(code);
}

const put = (caller: Person, projectId: string, userId: string, role: string) =>
	caller.agent.put(teamPath(projectId, userId)).send({ role });

const remove = (caller: Person, projectId: string, userId: string) =>
	caller.agent.delete(teamPath(projectId, userId));

describe("PUT /api/projects/:id/team/:userId", () => {
	test("repeating the request answers the same and keeps one membership", async () => {
		const { marina, helena } = world.people;
		const projectId = await createProject(marina);

		const first = await put(marina, projectId, helena.userId, "assistant");
		const second = await put(marina, projectId, helena.userId, "assistant");

		expect(first.status).toBe(200);
		expect(second.status).toBe(200);
		expect(second.body).toEqual(first.body);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: helena.userId, role: "assistant" },
		]);
	});

	test("after a removal, puts the person back with the role it asks for", async () => {
		const { marina, helena } = world.people;
		const projectId = await createProject(marina);
		await link(world.db, projectId, [[helena, "assistant"]]);
		expect((await remove(marina, projectId, helena.userId)).status).toBe(204);

		const res = await put(marina, projectId, helena.userId, "manager");

		expect(res.status).toBe(200);
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: helena.userId, role: "manager" },
		]);
	});

	test("refuses a role other than manager or assistant", async () => {
		const { marina, helena } = world.people;
		const projectId = await createProject(marina);

		const res = await put(marina, projectId, helena.userId, "admin");

		expectProblem(res, 400, "VALIDATION_FAILED");
		expect(await membershipsOf(world.db, projectId)).toEqual([]);
	});

	test.each([
		["someone from another organization", () => world.people.igor.userId],
		["an id no account has", () => randomUUID()],
	])("answers PERSON_NOT_FOUND for %s", async (_, target) => {
		const { marina } = world.people;
		const projectId = await createProject(marina);

		const res = await put(marina, projectId, target(), "assistant");

		expectProblem(res, 404, "PERSON_NOT_FOUND");
		expect(await membershipsOf(world.db, projectId)).toEqual([]);
	});
});

describe("PUT and DELETE /api/projects/:id/team/:userId", () => {
	test.each([
		[
			"PUT",
			(projectId: string, userId: string) =>
				put(world.people.marina, projectId, userId, "manager"),
		],
		[
			"DELETE",
			(projectId: string, userId: string) =>
				remove(world.people.marina, projectId, userId),
		],
	])(
		"%s on an admin of the organization answers PERSON_IS_ADMIN",
		async (_, send) => {
			const { marina } = world.people;
			const projectId = await createProject(marina);

			const res = await send(projectId, marina.userId);

			expectProblem(res, 409, "PERSON_IS_ADMIN");
			expect(await membershipsOf(world.db, projectId)).toEqual([]);
		},
	);

	test("DELETE of someone not on the team answers TEAM_MEMBER_NOT_FOUND", async () => {
		const { marina, helena } = world.people;
		const projectId = await createProject(marina);

		const res = await remove(marina, projectId, helena.userId);

		expectProblem(res, 404, "TEAM_MEMBER_NOT_FOUND");
	});

	test("taking someone off keeps their recent use of the project", async () => {
		const { marina, helena } = world.people;
		const projectId = await createProject(marina);
		await link(world.db, projectId, [[helena, "assistant"]]);
		expect((await helena.agent.get(`/api/projects/${projectId}`)).status).toBe(
			200,
		);

		expect((await remove(marina, projectId, helena.userId)).status).toBe(204);

		const uses = await world.db
			.select({ userId: projectUse.userId })
			.from(projectUse)
			.where(
				and(
					eq(projectUse.projectId, projectId),
					eq(projectUse.userId, helena.userId),
				),
			);
		expect(uses).toEqual([{ userId: helena.userId }]);
	});
});

describe("another organization", () => {
	test.each([
		[
			"lists",
			(projectId: string) => world.people.igor.agent.get(teamPath(projectId)),
		],
		[
			"puts someone on",
			(projectId: string) =>
				put(
					world.people.igor,
					projectId,
					world.people.helena.userId,
					"assistant",
				),
		],
		[
			"takes someone off",
			(projectId: string) =>
				remove(world.people.igor, projectId, world.people.gustavo.userId),
		],
	])("never %s the team: PROJECT_NOT_FOUND", async (_, send) => {
		const { marina, gustavo } = world.people;
		const projectId = await createProject(marina);
		await link(world.db, projectId, [[gustavo, "manager"]]);

		const res = await send(projectId);

		expectProblem(res, 404, "PROJECT_NOT_FOUND");
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: gustavo.userId, role: "manager" },
		]);
	});
});

describe("a delivered project", () => {
	test("lists its team, and refuses PUT and DELETE with PROJECT_DELIVERED", async () => {
		const { marina, gustavo, helena } = world.people;
		const projectId = await createProject(marina);
		await link(world.db, projectId, [[gustavo, "manager"]]);
		await deliverProject(marina, projectId);

		const team = await teamOf(gustavo, projectId);
		const putRes = await put(marina, projectId, helena.userId, "assistant");
		const deleteRes = await remove(marina, projectId, gustavo.userId);

		expect(team.members).toEqual([
			{
				userId: gustavo.userId,
				name: "Gustavo Lima",
				image: null,
				role: "manager",
			},
		]);
		expectProblem(putRes, 409, "PROJECT_DELIVERED");
		expectProblem(deleteRes, 409, "PROJECT_DELIVERED");
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: gustavo.userId, role: "manager" },
		]);
	});

	test("answers an assistant's change with FORBIDDEN: the caller's role is checked before the delivery", async () => {
		const { marina, gustavo, helena } = world.people;
		const projectId = await createProject(marina);
		await link(world.db, projectId, [[helena, "assistant"]]);
		await deliverProject(marina, projectId);

		const res = await put(helena, projectId, gustavo.userId, "assistant");

		expectProblem(res, 403, "FORBIDDEN");
	});

	test("answers a person from another organization with PROJECT_DELIVERED: the delivery is checked before the person", async () => {
		const { marina, igor } = world.people;
		const projectId = await createProject(marina);
		await deliverProject(marina, projectId);

		const res = await put(marina, projectId, igor.userId, "assistant");

		expectProblem(res, 409, "PROJECT_DELIVERED");
	});
});

describe("a team change at the same time as another", () => {
	async function untilARequestWaitsForTheProjectLock(): Promise<void> {
		for (;;) {
			const { rows } = await world.db.execute<{ waiting: number }>(
				sql`select count(*)::int as waiting from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query ilike '%for no key update%'`,
			);
			if (rows[0]!.waiting > 0) return;
		}
	}

	test("judges the caller by the role they hold once the other change is written", async () => {
		const { marina, gustavo } = world.people;
		const projectId = await createProject(marina);
		await link(world.db, projectId, [[gustavo, "manager"]]);

		let removal: Promise<{ status: number; body: unknown }> | undefined;
		await world.db.transaction(async (tx) => {
			await tx
				.select({ id: project.id })
				.from(project)
				.where(eq(project.id, projectId))
				.for("no key update");
			await tx
				.update(projectMember)
				.set({ role: "assistant" })
				.where(
					and(
						eq(projectMember.projectId, projectId),
						eq(projectMember.userId, gustavo.userId),
					),
				);
			removal = remove(gustavo, projectId, gustavo.userId).then((res) => res);
			await untilARequestWaitsForTheProjectLock();
		});

		expectProblem(await removal!, 403, "FORBIDDEN");
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: gustavo.userId, role: "assistant" },
		]);
	});
});
