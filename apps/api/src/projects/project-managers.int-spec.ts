import { problemDetailsSchema, projectManagersSchema } from "@bluprint/shared";
import { and, eq } from "drizzle-orm";
import request from "supertest";
import { projectMember } from "../db/schema";
import {
	PROJECTS,
	server,
	db,
	admin,
	linked,
	unlinked,
	paginated,
	projectThree,
	useProjectsWorld,
} from "../../test/projects-support";

useProjectsWorld({ catalog: false });

describe("GET /api/projects/managers", () => {
	const MANAGERS = `${PROJECTS}/managers`;

	test("lists whoever is manager on at least one project of the organization, by name", async () => {
		const res = await admin.agent.get(MANAGERS);

		expect(res.status).toBe(200);
		expect(projectManagersSchema.parse(res.body)).toEqual([
			{ id: admin.userId, name: "Admin da Construtora" },
			{ id: linked.userId, name: "Gerente Vinculada" },
		]);
	});

	test("leaves out someone who is only manager by default role", async () => {
		const res = await admin.agent.get(MANAGERS);

		const ids = projectManagersSchema.parse(res.body).map((m) => m.id);
		expect(ids).not.toContain(unlinked.userId);
	});

	test("lists a person once, however many projects they manage", async () => {
		await db.insert(projectMember).values({
			projectId: projectThree,
			userId: linked.userId,
			role: "manager",
		});

		const res = await admin.agent.get(MANAGERS);

		const ids = projectManagersSchema.parse(res.body).map((m) => m.id);
		expect(ids.filter((id) => id === linked.userId)).toHaveLength(1);

		await db
			.delete(projectMember)
			.where(
				and(
					eq(projectMember.projectId, projectThree),
					eq(projectMember.userId, linked.userId),
				),
			);
	});

	test("never lists someone from another organization", async () => {
		const res = await paginated.agent.get(MANAGERS);

		expect(res.status).toBe(200);
		expect(projectManagersSchema.parse(res.body)).toEqual([]);
	});

	test.each([
		["a manager", () => linked],
		["a member with no project", () => unlinked],
	])("refuses %s", async (_, caller) => {
		const res = await caller().agent.get(MANAGERS);

		expect(res.status).toBe(403);
		expect(problemDetailsSchema.parse(res.body).code).toBe("FORBIDDEN");
	});

	test("refuses an anonymous caller", async () => {
		const res = await request(server).get(MANAGERS);

		expect(res.status).toBe(401);
		expect(problemDetailsSchema.parse(res.body).code).toBe("UNAUTHORIZED");
	});
});
