import { problemDetailsSchema, projectListSchema } from "@bluprint/shared";
import request from "supertest";
import { project, projectMember } from "../db/schema";
import { organizationOf } from "../../test/auth-support";
import {
	PROJECTS,
	db,
	admin,
	linked,
	unlinked,
	outsider,
	paginated,
	projectOne,
	projectTwo,
	page,
	useProjectsWorld,
} from "../../test/projects-support";

useProjectsWorld({ catalog: true });

describe("GET /api/projects search", () => {
	async function namesFor(q: string, extra = "") {
		const params = new URLSearchParams({ q, sort: "name" });
		return page(`${params.toString()}${extra}`);
	}

	test("finds a name by a substring, ignoring accents", async () => {
		const { items, total } = await namesFor("edificio");

		expect(items.map((p) => p.name)).toEqual([
			"Edifício Aurora",
			"Edificio Brisa",
		]);
		expect(total).toBe(2);
	});

	test("finds a name by an accented query, ignoring what the name spells plain", async () => {
		const { items } = await namesFor("edifício");

		expect(items.map((p) => p.name)).toEqual([
			"Edifício Aurora",
			"Edificio Brisa",
		]);
	});

	test("finds a name by any word of it, ignoring case", async () => {
		expect((await namesFor("MOINHOS")).items.map((p) => p.name)).toEqual([
			"Casa Moinhos",
		]);
		expect((await namesFor("agata")).items.map((p) => p.name)).toEqual([
			"Ágata Residencial",
		]);
	});

	test("finds a substring in the middle of a word", async () => {
		expect((await namesFor("plica")).items.map((p) => p.name)).toEqual([
			"Obra Duplicada",
			"Obra Duplicada",
			"Obra Duplicada",
		]);
	});

	test("takes a blank query as no search", async () => {
		expect((await namesFor("   ")).total).toBe(26);
	});

	test("takes % and _ as themselves, not as wildcards", async () => {
		expect((await namesFor("%")).total).toBe(0);
		expect((await namesFor("_")).total).toBe(0);
		expect((await namesFor("Bloco_C")).total).toBe(0);
	});

	test("answers the total of the search across every page", async () => {
		const first = await page("q=residencial&pageSize=5");

		expect(first.total).toBe(12);
		expect(first.items).toHaveLength(5);
		expect((await page("q=residencial&pageSize=5&page=3")).items).toHaveLength(
			2,
		);
	});

	test("answers no items and total 0 when nothing matches", async () => {
		expect(await page("q=brisa-inexistente")).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});
	});

	test("never reaches another organization's project", async () => {
		expect((await namesFor("moinhos")).items.map((p) => p.name)).toEqual([
			"Casa Moinhos",
		]);

		const other = projectListSchema.parse(
			(await admin.agent.get(`${PROJECTS}?q=residencial`)).body,
		);
		expect(other).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});

		const own = projectListSchema.parse(
			(await admin.agent.get(`${PROJECTS}?q=casa`)).body,
		);
		expect(own.items.map((p) => p.id)).toEqual([projectOne]);
	});

	test("narrows a member to their own projects, not the organization's", async () => {
		const res = await linked.agent.get(`${PROJECTS}?q=galpao`);

		expect(projectListSchema.parse(res.body)).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});
	});

	test("rejects a query over 100 characters", async () => {
		const res = await paginated.agent.get(`${PROJECTS}?q=${"a".repeat(101)}`);

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});
});

describe("GET /api/projects manager filter", () => {
	async function listAs(
		caller: { agent: ReturnType<typeof request.agent> },
		query: string,
	) {
		const res = await caller.agent.get(`${PROJECTS}?${query}`);
		expect(res.status).toBe(200);
		return projectListSchema.parse(res.body);
	}

	test("the admin sees only the projects where that person is manager, with the matching total", async () => {
		const { items, total } = await listAs(admin, `manager=${linked.userId}`);

		expect(items.map((p) => p.id)).toEqual([projectOne]);
		expect(total).toBe(1);
	});

	test("a project where the person is only assistant does not count", async () => {
		const { items } = await listAs(admin, `manager=${linked.userId}`);

		expect(items.map((p) => p.id)).not.toContain(projectTwo);
	});

	test("a person whose only manager role is the default one matches no project", async () => {
		expect(await listAs(admin, `manager=${unlinked.userId}`)).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});
	});

	test("the admin cannot reach another organization's project through its manager", async () => {
		const [foreign] = await db
			.insert(project)
			.values({
				organizationId: await organizationOf(db, outsider.userId),
				name: "Obra de Outra Construtora",
			})
			.returning({ id: project.id });
		await db.insert(projectMember).values({
			projectId: foreign!.id,
			userId: outsider.userId,
			role: "manager",
		});
		expect(
			(await listAs(outsider, `manager=${outsider.userId}`)).items.map(
				(p) => p.id,
			),
		).toEqual([foreign!.id]);

		expect(await listAs(admin, `manager=${outsider.userId}`)).toEqual({
			items: [],
			total: 0,
			counts: { active: 0, delivered: 0 },
		});
	});

	test("is ignored for someone who is not the admin", async () => {
		const { items, total } = await listAs(linked, `manager=${admin.userId}`);

		expect(items.map((p) => p.id).sort()).toEqual(
			[projectOne, projectTwo].sort(),
		);
		expect(total).toBe(2);
	});

	test("rejects an empty manager", async () => {
		const res = await admin.agent.get(`${PROJECTS}?manager=`);

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
	});
});
