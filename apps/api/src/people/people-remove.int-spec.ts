import { eq } from "drizzle-orm";
import request from "supertest";
import { z } from "zod";
import { session, user } from "../db/schema";
import {
	joinOrganization,
	organizationOf,
	PASSWORD,
	Person,
} from "../../test/auth-support";
import {
	db,
	defaultRoleOf,
	emailOf,
	expectProblem,
	insertProject,
	link,
	PEOPLE,
	projectRolesOf,
	server,
	signUps,
	usePeopleApp,
} from "../../test/people-support";

const SESSION_TOKEN = "better-auth.session_token";
const SESSION_DATA = "better-auth.session_data";
const COOKIE_CACHE_EXPIRED_MS = 5 * 60 * 1000 + 1000;
const REAL_TIMERS_EXCEPT_DATE = [
	"hrtime",
	"nextTick",
	"performance",
	"queueMicrotask",
	"requestAnimationFrame",
	"cancelAnimationFrame",
	"requestIdleCallback",
	"cancelIdleCallback",
	"setImmediate",
	"clearImmediate",
	"setInterval",
	"clearInterval",
	"setTimeout",
	"clearTimeout",
] as const;

let admin: Person;
let manager: Person;
let assistant: Person;

let torre: string;
let casa: string;

usePeopleApp();

beforeAll(async () => {
	admin = await signUps.add("Ana Admin");
	manager = await signUps.add("Bruno Gerente");
	assistant = await signUps.add("Carla Assistente");

	const organizationId = await organizationOf(db, admin.userId);
	await joinOrganization(db, manager, organizationId, "manager");
	await joinOrganization(db, assistant, organizationId, "assistant");

	torre = await insertProject(organizationId, "Torre Ipê");
	casa = await insertProject(organizationId, "Casa Moinhos", "delivered");

	await link(torre, manager.userId, "manager");
	await link(casa, manager.userId, "assistant");
	await link(torre, assistant.userId, "assistant");
});

afterEach(() => {
	jest.useRealTimers();
});

async function signedInCookies(userId: string): Promise<string> {
	const res = await request(server)
		.post("/api/auth/sign-in/email")
		.send({ email: await emailOf(userId), password: PASSWORD });
	expect(res.status).toBe(200);

	const lines = z
		.array(z.string())
		.parse(res.headers["set-cookie"])
		.map((line) => line.split(";")[0] ?? "");
	const names = lines.map((pair) => pair.split("=")[0]);
	expect(names).toEqual(expect.arrayContaining([SESSION_TOKEN, SESSION_DATA]));
	return lines.join("; ");
}

describe("DELETE /api/organization/people/:userId", () => {
	test("ends the person's project memberships, delivered ones included, organization membership and sessions, and keeps the account", async () => {
		const cookies = await signedInCookies(manager.userId);
		const organization = () =>
			request(server).get("/api/organization").set("Cookie", cookies);
		const project = () =>
			request(server).get(`/api/projects/${torre}`).set("Cookie", cookies);
		expect((await organization()).status).toBe(200);
		expect((await project()).status).toBe(200);

		const res = await admin.agent.delete(`${PEOPLE}/${manager.userId}`);

		expect(res.status).toBe(204);
		expect(res.text).toBe("");
		expect(await projectRolesOf(manager.userId)).toEqual([]);
		expect(await defaultRoleOf(manager.userId)).toBeUndefined();
		expect(
			await db.select().from(session).where(eq(session.userId, manager.userId)),
		).toEqual([]);
		expect(
			await db.query.user.findFirst({ where: eq(user.id, manager.userId) }),
		).toBeDefined();
		expect(await projectRolesOf(assistant.userId)).toHaveLength(1);
		expectProblem(
			await admin.agent.get(`${PEOPLE}/${manager.userId}`),
			404,
			"PERSON_NOT_FOUND",
		);

		expectProblem(await organization(), 404, "ORGANIZATION_NOT_FOUND");
		expectProblem(await project(), 404, "PROJECT_NOT_FOUND");

		jest.useFakeTimers({ doNotFake: [...REAL_TIMERS_EXCEPT_DATE] });
		jest.setSystemTime(Date.now() + COOKIE_CACHE_EXPIRED_MS);

		expectProblem(await organization(), 401, "UNAUTHORIZED");
		expectProblem(await project(), 401, "UNAUTHORIZED");
	});
});
