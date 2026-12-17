import { randomUUID } from "node:crypto";
import {
	PROJECT_NOT_FOUND,
	problemDetailsSchema,
	projectListSchema,
	projectSummarySchema,
} from "@bluprint/shared";
import request from "supertest";
import {
	PROJECTS,
	server,
	admin,
	linked,
	unlinked,
	outsider,
	projectOne,
	projectTwo,
	projectThree,
	useProjectsWorld,
} from "../../test/projects-support";

useProjectsWorld({ catalog: false });

describe("GET /api/projects", () => {
	test("a project member sees only their projects, with the effective role", async () => {
		const res = await linked.agent.get(PROJECTS);

		expect(res.status).toBe(200);
		const { items, total } = projectListSchema.parse(res.body);
		expect(items).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: projectOne, role: "manager" }),
				expect.objectContaining({ id: projectTwo, role: "assistant" }),
			]),
		);
		expect(items.map((p) => p.id)).not.toContain(projectThree);
		expect(items).toHaveLength(2);
		expect(total).toBe(2);
	});

	test("reports each project's reserved units, none used yet", async () => {
		const res = await linked.agent.get(PROJECTS);

		const { items } = projectListSchema.parse(res.body);
		expect(items.find((p) => p.id === projectOne)?.units).toEqual({
			reserved: 40,
			used: 0,
		});
		expect(items.find((p) => p.id === projectTwo)?.units).toEqual({
			reserved: 0,
			used: 0,
		});
	});

	test("an organization member with no project membership sees nothing", async () => {
		const res = await unlinked.agent.get(PROJECTS);

		expect(res.status).toBe(200);
		expect(projectListSchema.parse(res.body)).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});
	});

	test("the organization admin sees every project, reported as admin", async () => {
		const res = await admin.agent.get(PROJECTS);

		expect(res.status).toBe(200);
		const { items, total } = projectListSchema.parse(res.body);
		expect(items).toHaveLength(3);
		expect(total).toBe(3);
		expect(items).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: projectTwo, role: "admin" }),
				expect.objectContaining({ id: projectThree, role: "admin" }),
			]),
		);
	});

	test("the effective role wins over admin when the admin is also a project_member", async () => {
		const res = await admin.agent.get(PROJECTS);

		const { items } = projectListSchema.parse(res.body);
		expect(items).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ id: projectOne, role: "manager" }),
			]),
		);
	});

	test("a caller from another organization sees nothing", async () => {
		const res = await outsider.agent.get(PROJECTS);

		expect(res.status).toBe(200);
		expect(projectListSchema.parse(res.body)).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});
	});

	test("refuses an anonymous caller", async () => {
		const res = await request(server).get(PROJECTS);

		expect(res.status).toBe(401);
		expect(problemDetailsSchema.parse(res.body).code).toBe("UNAUTHORIZED");
	});

	test("never leaks a field outside the shared response schema", async () => {
		const res = await admin.agent.get(PROJECTS);

		const body = res.body as { items: Record<string, unknown>[] };
		expect(Object.keys(body).sort()).toEqual(["counts", "items", "total"]);
		for (const row of body.items) {
			expect(Object.keys(row).sort()).toEqual(
				[
					"createdAt",
					"delivery",
					"id",
					"isNew",
					"lastActivityAt",
					"name",
					"role",
					"status",
					"units",
				].sort(),
			);
		}
	});
});

describe("GET /api/projects/:id", () => {
	const read = (id: string) => `${PROJECTS}/${id}`;

	test("the organization admin reads any project of the organization, reported as admin", async () => {
		const res = await admin.agent.get(read(projectThree));

		expect(res.status).toBe(200);
		expect(projectSummarySchema.parse(res.body)).toMatchObject({
			id: projectThree,
			name: "Galpão Sul",
			role: "admin",
			status: "active",
		});
	});

	test("the effective role wins over admin when the admin is also a project_member", async () => {
		const res = await admin.agent.get(read(projectOne));

		expect(projectSummarySchema.parse(res.body).role).toBe("manager");
	});

	test("a manager reads their project", async () => {
		const res = await linked.agent.get(read(projectOne));

		expect(res.status).toBe(200);
		expect(projectSummarySchema.parse(res.body)).toMatchObject({
			id: projectOne,
			role: "manager",
		});
	});

	test("an assistant reads their project", async () => {
		const res = await linked.agent.get(read(projectTwo));

		expect(res.status).toBe(200);
		expect(projectSummarySchema.parse(res.body)).toMatchObject({
			id: projectTwo,
			role: "assistant",
		});
	});

	test("answers the very summary the list gives", async () => {
		const listed = projectListSchema
			.parse((await linked.agent.get(PROJECTS)).body)
			.items.find((p) => p.id === projectOne);

		const res = await linked.agent.get(read(projectOne));

		expect(projectSummarySchema.parse(res.body)).toEqual(listed);
	});

	test("answers 404 PROJECT_NOT_FOUND to a member with no membership on the project", async () => {
		const res = await linked.agent.get(read(projectThree));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("answers 404 PROJECT_NOT_FOUND to an organization member linked to no project", async () => {
		const res = await unlinked.agent.get(read(projectOne));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("answers 404 PROJECT_NOT_FOUND for another organization's project", async () => {
		const res = await outsider.agent.get(read(projectOne));

		expect(res.status).toBe(404);
		expect(problemDetailsSchema.parse(res.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("answers the same 404 to a project that does not exist, revealing nothing", async () => {
		const missing = await admin.agent.get(read(randomUUID()));
		const foreign = await outsider.agent.get(read(projectOne));

		expect(missing.status).toBe(404);
		expect(foreign.status).toBe(404);
		const { instance: _missing, ...missingProblem } =
			problemDetailsSchema.parse(missing.body);
		const { instance: _foreign, ...foreignProblem } =
			problemDetailsSchema.parse(foreign.body);
		expect(missingProblem).toEqual(foreignProblem);
		expect(missingProblem.code).toBe(PROJECT_NOT_FOUND);
	});

	test("rejects an id that is not a UUID with a validation failure", async () => {
		const res = await admin.agent.get(read("not-a-uuid"));

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});

	test("refuses an anonymous caller", async () => {
		const res = await request(server).get(read(projectOne));

		expect(res.status).toBe(401);
		expect(problemDetailsSchema.parse(res.body).code).toBe("UNAUTHORIZED");
	});
});
