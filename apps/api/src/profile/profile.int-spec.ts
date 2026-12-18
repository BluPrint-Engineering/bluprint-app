import { profileSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { z } from "zod";
import { createAccount, type Person } from "../../test/auth-support";
import {
	db,
	expectProblem,
	server,
	signUps,
	usePeopleApp,
} from "../../test/people-support";
import { SUPERTEST_CONNECTS_TO } from "../../test/boot-app";
import { session, user } from "../db/schema";

const PROFILE = "/api/me/profile";
const sessionSchema = z.object({ user: z.object({ name: z.string() }) });

usePeopleApp();

let maria: Person;

beforeEach(async () => {
	maria = await createAccount(server, "Maria Souza");
	await signUps.record(maria.userId);
});

async function nameInDatabase(): Promise<string> {
	const found = await db.query.user.findFirst({
		columns: { name: true },
		where: eq(user.id, maria.userId),
	});
	return found!.name;
}

describe("PATCH /api/me/profile", () => {
	test("saves the name and the cookies of the answer already read it", async () => {
		const res = await maria.agent.patch(PROFILE).send({ name: "Maria Lima" });

		expect(res.status).toBe(200);
		expect(profileSchema.parse(res.body)).toEqual({
			name: "Maria Lima",
			image: null,
		});
		expect(await nameInDatabase()).toBe("Maria Lima");

		const cookies = res.headers["set-cookie"] as unknown as string[];
		expect(cookies.join(";")).toContain("better-auth.session_token");
		expect(cookies.join(";")).toContain("better-auth.session_data");

		const fresh = request.agent(server);
		fresh.jar.setCookies(cookies, SUPERTEST_CONNECTS_TO, "/");
		const session = await fresh.get("/api/auth/get-session");
		expect(sessionSchema.parse(session.body).user.name).toBe("Maria Lima");
	});

	test("saves the name without surrounding spaces", async () => {
		const res = await maria.agent
			.patch(PROFILE)
			.send({ name: "   Maria Lima \t" });

		expect(res.status).toBe(200);
		expect(profileSchema.parse(res.body).name).toBe("Maria Lima");
		expect(await nameInDatabase()).toBe("Maria Lima");
	});

	test.each([
		["2 characters", "Ma"],
		["2 characters between spaces", "  Ma  "],
		["121 characters", "a".repeat(121)],
	])("refuses a name of %s and leaves the database alone", async (_, name) => {
		const res = await maria.agent.patch(PROFILE).send({ name });

		expectProblem(res, 400, "VALIDATION_FAILED");
		expect(await nameInDatabase()).toBe("Maria Souza");
	});

	test("refuses a body without a name", async () => {
		const res = await maria.agent.patch(PROFILE).send({ image: "x" });

		expectProblem(res, 400, "VALIDATION_FAILED");
		expect(await nameInDatabase()).toBe("Maria Souza");
	});

	test("answers 401 once the session row is gone, whatever the cookie cache says", async () => {
		await maria.agent.get("/api/auth/get-session");
		await db.delete(session).where(eq(session.userId, maria.userId));

		const res = await maria.agent.patch(PROFILE).send({ name: "Maria Lima" });

		expect(res.status).toBe(401);
		expect(JSON.stringify(res.headers["set-cookie"] ?? [])).not.toContain(
			"session_data",
		);
		expect(await nameInDatabase()).toBe("Maria Souza");
	});

	test("answers 401 without a session", async () => {
		const res = await request(server)
			.patch(PROFILE)
			.send({ name: "Maria Lima" });

		expect(res.status).toBe(401);
		expect(await nameInDatabase()).toBe("Maria Souza");
	});
});

describe("POST /api/auth/update-user", () => {
	test("is closed with a session and writes nothing", async () => {
		const res = await maria.agent
			.post("/api/auth/update-user")
			.send({ name: "", image: "https://example.com/x.png" });

		expect(res.status).toBe(404);
		expect(await nameInDatabase()).toBe("Maria Souza");
	});
});
