import type request from "supertest";
import { and, eq, sql } from "drizzle-orm";
import { link, useTeamWorld } from "../../test/project-team-support";
import {
	addToTeams,
	expectProblem,
	insertProject,
	membershipsOf,
} from "../../test/team-additions-support";
import { member, project, projectMember } from "../db/schema";
import { TeamAdditionsRepository } from "./team-additions.repository";

const world = useTeamWorld({
	rafael: { name: "Rafael Souza", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	marcos: { name: "Marcos Vieira", seat: "manager" },
	elisa: { name: "Elisa Ramos", seat: "assistant" },
});

async function untilWaitingOrDone(
	batch: { done: boolean },
	query: string,
): Promise<void> {
	for (;;) {
		if (batch.done) return;
		const { rows } = await world.db.execute<{ waiting: number }>(
			sql`select count(*)::int as waiting from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query ilike ${query}`,
		);
		if (rows[0]!.waiting > 0) return;
	}
}

/** supertest sends nothing until something awaits the request, so this starts it at once. */
function started(sent: PromiseLike<request.Response>) {
	const res = Promise.resolve(sent);
	const batch = { done: false, res };
	void res.finally(() => {
		batch.done = true;
	});
	return batch;
}

describe("a batch at the same time as another change", () => {
	test("judges a manager by the role they hold once a team change on the project is written", async () => {
		const { rafael, carla, elisa } = world.people;
		const projectId = await insertProject(
			world.db,
			rafael,
			"Residencial Aurora",
		);
		await link(world.db, projectId, [[carla, "manager"]]);

		let batch: ReturnType<typeof started> | undefined;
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
						eq(projectMember.userId, carla.userId),
					),
				);
			batch = started(
				addToTeams(carla, {
					people: [{ userId: elisa.userId, role: "assistant" }],
					projectIds: [projectId],
				}),
			);
			await untilWaitingOrDone(batch, '%from "project" where%for share');
		});

		expectProblem(await batch!.res, 403, "FORBIDDEN");
		expect(await membershipsOf(world.db, projectId)).toEqual([
			{ userId: carla.userId, role: "assistant", addedBy: null },
		]);
	});

	test("refuses a manager removed from the organization while the batch waits", async () => {
		const { rafael, marcos, elisa } = world.people;
		const projectId = await insertProject(world.db, rafael, "Edifício Brisa");
		await link(world.db, projectId, [[marcos, "manager"]]);

		let batch: ReturnType<typeof started> | undefined;
		await world.db.transaction(async (tx) => {
			await tx
				.select({ id: member.id })
				.from(member)
				.where(eq(member.userId, marcos.userId))
				.for("update");
			await tx
				.delete(projectMember)
				.where(eq(projectMember.userId, marcos.userId));
			await tx.delete(member).where(eq(member.userId, marcos.userId));
			batch = started(
				addToTeams(marcos, {
					people: [{ userId: elisa.userId, role: "assistant" }],
					projectIds: [projectId],
				}),
			);
			await untilWaitingOrDone(batch, '%from "member" where%for update');
		});

		expectProblem(await batch!.res, 404, "ORGANIZATION_NOT_FOUND");
		expect(await membershipsOf(world.db, projectId)).toEqual([]);
	});
});

describe("a batch that fails after its first write", () => {
	test("leaves no membership behind", async () => {
		const { rafael, elisa } = world.people;
		const projectId = await insertProject(world.db, rafael, "Bloco C");
		const forgetUse = jest
			.spyOn(TeamAdditionsRepository.prototype, "forgetUse")
			.mockRejectedValueOnce(new Error("project use cleanup failed"));
		const logged = jest.spyOn(console, "error").mockImplementation(() => {});

		const res = await addToTeams(rafael, {
			people: [{ userId: elisa.userId, role: "assistant" }],
			projectIds: [projectId],
		});

		forgetUse.mockRestore();
		logged.mockRestore();
		expect(res.status).toBe(500);
		expect(await membershipsOf(world.db, projectId)).toEqual([]);
	});
});
