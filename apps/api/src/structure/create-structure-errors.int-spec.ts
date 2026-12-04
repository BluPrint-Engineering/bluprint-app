import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { problemDetailsSchema } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { configureApp, nestApplicationOptions } from "../app";
import { AppModule } from "../app.module";
import { DATABASE, Database } from "../db/database.module";
import { member, organization, project, user } from "../db/schema";

let app: INestApplication;
let agent: ReturnType<typeof request.agent>;
let db: Database;
let userId: string;
let organizationId: string;
let projectId: string;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();
	app = moduleRef.createNestApplication(nestApplicationOptions);
	configureApp(app);
	await app.init();
	db = app.get<Database>(DATABASE);

	agent = request.agent(app.getHttpServer() as Server);
	const res = await agent.post("/api/auth/sign-up/email").send({
		email: `${randomUUID()}@example.com`,
		password: "senha-de-obra-123",
		name: "Admin da Construtora",
	});
	userId = (res.body as { user: { id: string } }).user.id;
	const found = await db.query.member.findFirst({
		where: eq(member.userId, userId),
	});
	organizationId = found!.organizationId;
	const [created] = await db
		.insert(project)
		.values({
			organizationId: found!.organizationId,
			name: "Casa Moinhos",
			reservedUnits: 100,
		})
		.returning({ id: project.id });
	projectId = created!.id;
});

afterAll(async () => {
	try {
		await db.delete(organization).where(eq(organization.id, organizationId));
		await db.delete(user).where(eq(user.id, userId));
	} finally {
		await app.close();
	}
});

describe("POST /api/projects/:id/structure with several invalid inputs", () => {
	it("lists each problem in the order the request is read", async () => {
		const typologyId = randomUUID();
		const roomId = randomUUID();
		const locationId = randomUUID();
		const disciplineId = randomUUID();
		const parentId = randomUUID();
		const typology = (rooms: { id: string; name: string }[]) => ({
			id: typologyId,
			name: `Tipologia ${randomUUID().slice(0, 4)}`,
			locationType: "unit",
			rooms,
		});

		const res = await agent.post(`/api/projects/${projectId}/structure`).send({
			disciplines: [
				{ id: disciplineId, name: "Elétrica", appliesEverywhere: true },
				{ id: disciplineId, name: "Hidráulica", appliesEverywhere: true },
			],
			typologies: [
				typology([
					{ id: roomId, name: "Cozinha" },
					{ id: roomId, name: "cozinha" },
					{ id: roomId, name: "COZINHA" },
				]),
				typology([{ id: randomUUID(), name: "Sala" }]),
			],
			locations: [
				{
					id: locationId,
					parentId,
					type: "unit",
					name: "101",
					rooms: [
						{ id: roomId, name: "Sala" },
						{ id: roomId, name: "sala" },
						{ id: roomId, name: "SALA" },
					],
				},
				{
					id: locationId,
					parentId,
					type: "unit",
					name: "102",
					rooms: [],
					droppedRooms: [randomUUID()],
				},
			],
		});

		expect(res.status).toBe(400);
		const problem = problemDetailsSchema.parse(res.body);
		expect(problem.code).toBe("VALIDATION_FAILED");
		const share = (what: string) => `Two ${what} in the request share an id.`;
		expect(
			problem.errors?.map(({ pointer, detail }) => [pointer, detail]),
		).toEqual([
			["/body/disciplines/1/id", share("disciplines")],
			["/body/typologies/0/rooms/1/id", share("rooms")],
			[
				"/body/typologies/0/rooms/1/name",
				"A typology lists the same room name twice.",
			],
			["/body/typologies/0/rooms/2/id", share("rooms")],
			[
				"/body/typologies/0/rooms/2/name",
				"A typology lists the same room name twice.",
			],
			["/body/typologies/1/id", share("typologies")],
			["/body/locations/0/rooms/1/id", share("rooms")],
			[
				"/body/locations/0/rooms/1/name",
				"A location lists the same room name twice.",
			],
			["/body/locations/0/rooms/2/id", share("rooms")],
			[
				"/body/locations/0/rooms/2/name",
				"A location lists the same room name twice.",
			],
			["/body/locations/1/id", share("locations")],
			[
				"/body/locations/1/droppedRooms",
				"Only a location that follows a typology takes rooms out.",
			],
		]);
	});
});
