import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import {
	joinOrganization,
	organizationOf,
	Person,
	SignUps,
} from "../../test/auth-support";
import { bootApp } from "../../test/boot-app";
import { AppModule } from "../app.module";
import { DATABASE, Database } from "../db/database.module";
import {
	contractor,
	contractorDiscipline,
	project,
	projectMember,
} from "../db/schema";

let app: INestApplication;
let db: Database;
let signUps: SignUps | undefined;

let admin: Person;
let manager: Person;
let assistant: Person;
let unlinked: Person;
let otherAdmin: Person;

interface Listed {
	id: string;
	name: string;
	active: boolean;
	deactivatedAt: string | null;
	deactivatedBy: string | null;
	disciplineIds: string[];
	pendingPins: number;
}

const path = (projectId: string, rest = "") =>
	`/api/projects/${projectId}/contractors${rest}`;

async function createProject(person: Person): Promise<string> {
	const id = randomUUID();
	const res = await person.agent
		.post("/api/projects")
		.send({ id, name: "Casa Moinhos", units: 1 });
	expect(res.status).toBe(201);
	return id;
}

const add = (person: Person, projectId: string, name: string) =>
	person.agent.post(path(projectId)).send({ name });

async function listOf(person: Person, projectId: string): Promise<Listed[]> {
	const res = await person.agent.get(path(projectId));
	expect(res.status).toBe(200);
	return (res.body as { items: Listed[] }).items;
}

async function disciplineIds(projectId: string) {
	const res = await admin.agent.get(`/api/projects/${projectId}/disciplines`);
	const items = (res.body as { items: { id: string; name: string }[] }).items;
	return Object.fromEntries(items.map(({ id, name }) => [name, id])) as Record<
		string,
		string
	>;
}

async function linkTeam(projectId: string) {
	await db.insert(projectMember).values([
		{ projectId, userId: manager.userId, role: "manager" },
		{ projectId, userId: assistant.userId, role: "assistant" },
	]);
}

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	const server = app.getHttpServer() as Server;
	db = app.get<Database>(DATABASE);
	signUps = new SignUps(server, db);

	admin = await signUps.add("Admin da Construtora");
	manager = await signUps.add("Gerente Vinculada");
	assistant = await signUps.add("Assistente Vinculado");
	unlinked = await signUps.add("Gerente Sem Vínculo");
	otherAdmin = await signUps.add("Admin de Outra Construtora");

	const organizationId = await organizationOf(db, admin.userId);
	await joinOrganization(db, manager, organizationId, "manager");
	await joinOrganization(db, assistant, organizationId, "assistant");
	await joinOrganization(db, unlinked, organizationId, "manager");
});

afterAll(async () => {
	try {
		await signUps?.removeAll();
	} finally {
		await app.close();
	}
});

describe("POST /api/projects/:id/contractors", () => {
	test("creates an active contractor with no discipline and zero pending pins", async () => {
		const projectId = await createProject(admin);

		const res = await add(admin, projectId, "  Hellers Instalações ");

		expect(res.status).toBe(201);
		expect(res.body).toEqual({
			id: expect.any(String) as string,
			name: "Hellers Instalações",
			active: true,
			deactivatedAt: null,
			deactivatedBy: null,
			disciplineIds: [],
			pendingPins: 0,
		});
	});

	test.each(["wack", "WACK", " Wack  ", "Wáck"])(
		"refuses %j when Wack already exists, ignoring accent and case",
		async (name) => {
			const projectId = await createProject(admin);
			await add(admin, projectId, "Wack");

			const res = await add(admin, projectId, name);

			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "CONTRACTOR_NAME_TAKEN" });
			expect(await listOf(admin, projectId)).toHaveLength(1);
		},
	);

	test("refuses a name that differs only in repeated spaces", async () => {
		const projectId = await createProject(admin);
		await add(admin, projectId, "Hellers Instalações");

		const res = await add(admin, projectId, "Hellers   Instalações");

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "CONTRACTOR_NAME_TAKEN" });
	});

	test("accepts the same name in another project", async () => {
		const first = await createProject(admin);
		const second = await createProject(admin);
		await add(admin, first, "Wack");

		expect((await add(admin, second, "Wack")).status).toBe(201);
	});

	test("refuses a blank name and one over 60 characters", async () => {
		const projectId = await createProject(admin);

		for (const name of ["   ", "", "x".repeat(61)]) {
			const res = await add(admin, projectId, name);
			expect(res.status).toBe(400);
			expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
		}
	});

	test("two creations at once with the same name let exactly one pass", async () => {
		const projectId = await createProject(admin);

		const results = await Promise.all([
			add(admin, projectId, "Wack"),
			add(admin, projectId, "wack"),
		]);

		expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
	});
});

describe("GET /api/projects/:id/contractors", () => {
	test("lists active contractors first, each group by name ignoring accent", async () => {
		const projectId = await createProject(admin);
		const names = ["Zeta", "Água Viva", "Beta", "Alfa"];
		const ids: Record<string, string> = {};
		for (const name of names) {
			ids[name] = ((await add(admin, projectId, name)).body as Listed).id;
		}
		await admin.agent.post(path(projectId, `/${ids["Alfa"]}/deactivate`));

		expect((await listOf(admin, projectId)).map(({ name }) => name)).toEqual([
			"Água Viva",
			"Beta",
			"Zeta",
			"Alfa",
		]);
	});

	test("lists a contractor's disciplines in the order the disciplines are listed", async () => {
		const projectId = await createProject(admin);
		const byName = await disciplineIds(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;

		await admin.agent
			.patch(path(projectId, `/${created.id}`))
			.send({ disciplineIds: [byName["Elétrica"], byName["Hidráulica"]] });

		expect((await listOf(admin, projectId))[0]!.disciplineIds).toEqual([
			byName["Hidráulica"],
			byName["Elétrica"],
		]);
	});
});

describe("the OpenAPI document", () => {
	test("lists the five contractor routes", async () => {
		const res = await admin.agent.get("/api/docs/openapi.json");
		const paths = (res.body as { paths: Record<string, object> }).paths;

		const found = Object.entries(paths)
			.filter(([route]) => route.includes("/contractors"))
			.flatMap(([route, item]) =>
				Object.keys(item).map((method) => `${method} ${route}`),
			)
			.sort();

		expect(found).toEqual(
			[
				"get /api/projects/{id}/contractors",
				"post /api/projects/{id}/contractors",
				"patch /api/projects/{id}/contractors/{contractorId}",
				"post /api/projects/{id}/contractors/{contractorId}/deactivate",
				"post /api/projects/{id}/contractors/{contractorId}/reactivate",
			].sort(),
		);
	});
});

describe("PATCH /api/projects/:id/contractors/:contractorId", () => {
	test("renames and sets disciplines in one request, counting a repeated id once", async () => {
		const projectId = await createProject(admin);
		const byName = await disciplineIds(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;

		const res = await admin.agent
			.patch(path(projectId, `/${created.id}`))
			.send({
				name: "Wack Elétrica",
				disciplineIds: [byName["Elétrica"], byName["Elétrica"]],
			});

		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({
			id: created.id,
			name: "Wack Elétrica",
			disciplineIds: [byName["Elétrica"]],
		});
	});

	test("replaces the whole set, and an empty list clears it", async () => {
		const projectId = await createProject(admin);
		const byName = await disciplineIds(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		const url = path(projectId, `/${created.id}`);
		await admin.agent
			.patch(url)
			.send({ disciplineIds: [byName["Elétrica"], byName["Hidráulica"]] });

		const swapped = await admin.agent
			.patch(url)
			.send({ disciplineIds: [byName["Hidráulica"]] });
		const cleared = await admin.agent.patch(url).send({ disciplineIds: [] });

		expect((swapped.body as Listed).disciplineIds).toEqual([
			byName["Hidráulica"],
		]);
		expect((cleared.body as Listed).disciplineIds).toEqual([]);
	});

	test("keeps the disciplines when only the name changes", async () => {
		const projectId = await createProject(admin);
		const byName = await disciplineIds(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		const url = path(projectId, `/${created.id}`);
		await admin.agent.patch(url).send({ disciplineIds: [byName["Elétrica"]] });

		const res = await admin.agent.patch(url).send({ name: "Wack 2" });

		expect((res.body as Listed).disciplineIds).toEqual([byName["Elétrica"]]);
	});

	test("lets a contractor take its own name again with another spelling, and refuses another's", async () => {
		const projectId = await createProject(admin);
		const wack = (await add(admin, projectId, "Wack")).body as Listed;
		await add(admin, projectId, "Hellers");
		const url = path(projectId, `/${wack.id}`);

		const own = await admin.agent.patch(url).send({ name: "WÁCK" });
		const taken = await admin.agent.patch(url).send({ name: "hellers" });

		expect(own.status).toBe(200);
		expect(own.body).toMatchObject({ name: "WÁCK" });
		expect(taken.status).toBe(409);
		expect(taken.body).toMatchObject({ code: "CONTRACTOR_NAME_TAKEN" });
	});

	test("refuses General, a discipline of another project and an unknown one, changing nothing", async () => {
		const projectId = await createProject(admin);
		const other = await createProject(admin);
		const byName = await disciplineIds(projectId);
		const otherByName = await disciplineIds(other);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		const url = path(projectId, `/${created.id}`);
		await admin.agent.patch(url).send({ disciplineIds: [byName["Elétrica"]] });

		const general = await admin.agent
			.patch(url)
			.send({ name: "Novo", disciplineIds: [byName["Geral"]] });
		const foreign = await admin.agent
			.patch(url)
			.send({ disciplineIds: [otherByName["Elétrica"]] });
		const unknown = await admin.agent
			.patch(url)
			.send({ disciplineIds: [randomUUID()] });

		expect(general.status).toBe(409);
		expect(general.body).toMatchObject({ code: "DISCIPLINE_IS_GENERAL" });
		for (const res of [foreign, unknown]) {
			expect(res.status).toBe(400);
			expect(res.body).toMatchObject({ code: "DISCIPLINE_NOT_FOUND" });
		}
		expect((await listOf(admin, projectId))[0]).toMatchObject({
			name: "Wack",
			disciplineIds: [byName["Elétrica"]],
		});
	});

	test("refuses an empty body", async () => {
		const projectId = await createProject(admin);
		const created = (await add(admin, projectId, "Wack")).body as Listed;

		const res = await admin.agent
			.patch(path(projectId, `/${created.id}`))
			.send({});

		expect(res.status).toBe(400);
		expect(res.body).toMatchObject({ code: "VALIDATION_FAILED" });
	});

	test("answers 404 CONTRACTOR_NOT_FOUND for an unknown contractor and for one of another project", async () => {
		const mine = await createProject(admin);
		const other = await createProject(admin);
		const theirs = (await add(admin, other, "Wack")).body as Listed;

		for (const id of [randomUUID(), theirs.id]) {
			for (const [method, url, body] of [
				["patch", path(mine, `/${id}`), { name: "X" }],
				["post", path(mine, `/${id}/deactivate`), undefined],
				["post", path(mine, `/${id}/reactivate`), undefined],
			] as const) {
				const res = await admin.agent[method](url).send(body);
				expect(res.status).toBe(404);
				expect(res.body).toMatchObject({ code: "CONTRACTOR_NOT_FOUND" });
			}
		}
		expect((await listOf(admin, other))[0]!.name).toBe("Wack");
	});
});

describe("deactivate and reactivate", () => {
	test("deactivating records who and when, and keeps the name and disciplines", async () => {
		const projectId = await createProject(admin);
		await linkTeam(projectId);
		const byName = await disciplineIds(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		await admin.agent
			.patch(path(projectId, `/${created.id}`))
			.send({ disciplineIds: [byName["Elétrica"]] });

		const res = await assistant.agent.post(
			path(projectId, `/${created.id}/deactivate`),
		);

		expect(res.status).toBe(200);
		expect(res.body).toEqual({
			...created,
			active: false,
			deactivatedAt: expect.any(String) as string,
			deactivatedBy: assistant.userId,
			disciplineIds: [byName["Elétrica"]],
		});
	});

	test("deactivating again keeps the first record, and reactivating clears it", async () => {
		const projectId = await createProject(admin);
		await linkTeam(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		const off = path(projectId, `/${created.id}/deactivate`);
		const first = await admin.agent.post(off);

		const again = await manager.agent.post(off);
		const back = await manager.agent.post(
			path(projectId, `/${created.id}/reactivate`),
		);
		const backAgain = await manager.agent.post(
			path(projectId, `/${created.id}/reactivate`),
		);

		expect(again.body).toEqual(first.body);
		expect(back.status).toBe(200);
		expect(back.body).toEqual(created);
		expect(backAgain.body).toEqual(created);
	});

	test("a deactivated contractor still holds its name", async () => {
		const projectId = await createProject(admin);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		await admin.agent.post(path(projectId, `/${created.id}/deactivate`));

		expect((await add(admin, projectId, "wack")).status).toBe(409);
	});
});

describe("who can read and write", () => {
	test("lets the admin without a role in the project, a manager and an assistant do everything", async () => {
		const projectId = await createProject(admin);
		await linkTeam(projectId);

		for (const person of [admin, manager, assistant]) {
			const created = await add(person, projectId, `De ${person.userId}`);
			expect(created.status).toBe(201);
			const url = path(projectId, `/${(created.body as Listed).id}`);
			expect(
				(await person.agent.patch(url).send({ name: "Z" + person.userId }))
					.status,
			).toBe(200);
			expect((await person.agent.post(`${url}/deactivate`)).status).toBe(200);
			expect((await person.agent.post(`${url}/reactivate`)).status).toBe(200);
			expect((await person.agent.get(path(projectId))).status).toBe(200);
		}
		expect(await listOf(manager, projectId)).toHaveLength(3);
	});

	test("answers 404 PROJECT_NOT_FOUND to someone without a link and to another organization, on every route", async () => {
		const projectId = await createProject(admin);
		await linkTeam(projectId);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		const url = path(projectId, `/${created.id}`);

		for (const person of [unlinked, otherAdmin]) {
			for (const res of [
				await person.agent.get(path(projectId)),
				await add(person, projectId, "Invasora"),
				await person.agent.patch(url).send({ name: "Invasora" }),
				await person.agent.post(`${url}/deactivate`),
				await person.agent.post(`${url}/reactivate`),
			]) {
				expect(res.status).toBe(404);
				expect(res.body).toMatchObject({ code: "PROJECT_NOT_FOUND" });
			}
		}
		expect(await listOf(admin, projectId)).toEqual([created]);
	});
});

describe("a delivered project", () => {
	test("keeps listing its contractors, with no disciplines and zero pending pins, and refuses every write with PROJECT_DELIVERED", async () => {
		const projectId = await createProject(admin);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		expect(created).toMatchObject({ disciplineIds: [], pendingPins: 0 });
		await db
			.update(project)
			.set({ status: "delivered", deliveredAt: new Date() })
			.where(eq(project.id, projectId));
		const url = path(projectId, `/${created.id}`);

		for (const res of [
			await add(admin, projectId, "Hellers"),
			await admin.agent.patch(url).send({ name: "Z" }),
			await admin.agent.post(`${url}/deactivate`),
			await admin.agent.post(`${url}/reactivate`),
		]) {
			expect(res.status).toBe(409);
			expect(res.body).toMatchObject({ code: "PROJECT_DELIVERED" });
		}
		expect(await listOf(admin, projectId)).toEqual([created]);
	});
});

describe("the contractor tables", () => {
	test("the database refuses a name equal without accents, and removing the project removes its contractors", async () => {
		const projectId = await createProject(admin);
		await add(admin, projectId, "Água");

		await expect(
			db.insert(contractor).values({ projectId, name: "agua" }),
		).rejects.toThrow();

		await db.delete(project).where(eq(project.id, projectId));
		expect(
			await db.query.contractor.findMany({
				where: eq(contractor.projectId, projectId),
			}),
		).toEqual([]);
	});

	test("the database refuses a discipline of another project", async () => {
		const projectId = await createProject(admin);
		const other = await createProject(admin);
		const created = (await add(admin, projectId, "Wack")).body as Listed;
		const foreign = (await disciplineIds(other))["Elétrica"]!;

		await expect(
			db.insert(contractorDiscipline).values({
				contractorId: created.id,
				disciplineId: foreign,
				projectId,
			}),
		).rejects.toThrow();
	});
});
