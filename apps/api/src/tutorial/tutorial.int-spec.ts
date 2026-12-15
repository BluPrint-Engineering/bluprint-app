import { Server } from "node:http";
import {
	problemDetailsSchema,
	TUTORIAL_CHAPTERS,
	tutorialSeenSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { Person, SignUps } from "../../test/auth-support";
import { bootApp } from "../../test/boot-app";
import { AppModule } from "../app.module";
import { DATABASE, Database } from "../db/database.module";
import { tutorialSeen, user } from "../db/schema";

const TUTORIAL = "/api/me/tutorial";

let app: INestApplication;
let db: Database;
let signUps: SignUps;
let ana: Person;
let bruno: Person;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();
	app = await bootApp(moduleRef);
	db = app.get<Database>(DATABASE);
	signUps = new SignUps(app.getHttpServer() as Server, db);
	ana = await signUps.add("Ana Engenheira");
	bruno = await signUps.add("Bruno Engenheiro");
});

afterAll(async () => {
	await signUps.removeAll();
	await app.close();
});

async function seenBy(person: Person) {
	const res = await person.agent.get(TUTORIAL);
	expect(res.status).toBe(200);
	return tutorialSeenSchema.parse(res.body).seen;
}

describe("GET /api/me/tutorial", () => {
	test("a person who saw nothing gets an empty list", async () => {
		expect(await seenBy(ana)).toEqual([]);
	});

	test("answers 401 without a session", async () => {
		const res = await request(app.getHttpServer() as Server).get(TUTORIAL);

		expect(res.status).toBe(401);
	});
});

describe("PUT /api/me/tutorial", () => {
	test("marks the chapters and lists them in the order of the steps", async () => {
		const res = await ana.agent
			.put(TUTORIAL)
			.send({ chapters: ["structure.areas", "structure.towers"] });

		expect(res.status).toBe(200);
		expect(tutorialSeenSchema.parse(res.body).seen).toEqual([
			"structure.towers",
			"structure.areas",
		]);
		expect(await seenBy(ana)).toEqual(["structure.towers", "structure.areas"]);
	});

	test("repeating a chapter, in the list or in a later call, keeps one row and its first date", async () => {
		const first = await db
			.select()
			.from(tutorialSeen)
			.where(eq(tutorialSeen.userId, ana.userId));
		const before = first.find((row) => row.chapter === "structure.towers");

		const res = await ana.agent.put(TUTORIAL).send({
			chapters: ["structure.towers", "structure.towers", "structure.types"],
		});

		expect(res.status).toBe(200);
		const rows = await db
			.select()
			.from(tutorialSeen)
			.where(eq(tutorialSeen.userId, ana.userId));
		expect(rows).toHaveLength(3);
		expect(
			rows.find((row) => row.chapter === "structure.towers")?.seenAt,
		).toEqual(before?.seenAt);
	});

	test("skipping marks all five chapters", async () => {
		const res = await ana.agent
			.put(TUTORIAL)
			.send({ chapters: [...TUTORIAL_CHAPTERS] });

		expect(res.status).toBe(200);
		expect(await seenBy(ana)).toEqual([...TUTORIAL_CHAPTERS]);
	});

	test("what one person saw is not seen by another", async () => {
		expect(await seenBy(bruno)).toEqual([]);
	});

	test("an unknown chapter answers 400 and marks nothing, even beside a known one", async () => {
		const res = await bruno.agent
			.put(TUTORIAL)
			.send({ chapters: ["structure.towers", "structure.unknown"] });

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("VALIDATION_FAILED");
		expect(await seenBy(bruno)).toEqual([]);
	});

	test("an empty list answers 400", async () => {
		const res = await bruno.agent.put(TUTORIAL).send({ chapters: [] });

		expect(res.status).toBe(400);
	});

	test("answers 401 without a session", async () => {
		const res = await request(app.getHttpServer() as Server)
			.put(TUTORIAL)
			.send({ chapters: ["structure.towers"] });

		expect(res.status).toBe(401);
	});

	test("deleting the person deletes what they saw", async () => {
		const carla = await signUps.add("Carla Engenheira");
		await carla.agent.put(TUTORIAL).send({ chapters: ["structure.towers"] });

		await db.delete(user).where(eq(user.id, carla.userId));

		const rows = await db
			.select()
			.from(tutorialSeen)
			.where(eq(tutorialSeen.userId, carla.userId));
		expect(rows).toEqual([]);
	});
});
