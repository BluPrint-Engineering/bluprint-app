import { pinEventListSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import {
	accountExists,
	deleteAccount,
	DELETION,
	expectProblem,
} from "../../test/account-deletion-support";
import {
	createAccount,
	organizationOf,
	PASSWORD,
	SignUps,
} from "../../test/auth-support";
import { useFilesWorld } from "../../test/files-support";
import { lookupOk } from "../../test/invitation-acceptance-support";
import {
	invite,
	mailTo,
	newEmail,
	tokenIn,
} from "../../test/invitations-support";
import { createPin, pinPath, pinSite } from "../../test/pins-support";
import {
	account,
	member,
	pin,
	pinEvent,
	projectMember,
	session,
	user,
} from "../db/schema";
import { MemoryMailTransport } from "../mail/transports/memory-mail-transport";

let signUps: SignUps | undefined;

afterAll(async () => {
	await signUps?.removeAll();
});

const world = useFilesWorld();

beforeAll(() => {
	signUps = new SignUps(world.server, world.db);
});

describe("POST /api/me/deletion", () => {
	test("deletes the account at once, keeps its pins and comments without an author, and ends the session", async () => {
		const { site, input } = await pinSite(world);
		const organizationId = await organizationOf(world.db, world.admin.userId);
		const leaving = await createAccount(world.server, "Gerente Que Sai");
		await world.db
			.insert(member)
			.values({ organizationId, userId: leaving.userId, role: "manager" });
		await world.db.insert(projectMember).values({
			projectId: site.projectId,
			userId: leaving.userId,
			role: "manager",
		});
		expect(
			await world.db
				.select()
				.from(projectMember)
				.where(eq(projectMember.userId, leaving.userId)),
		).toHaveLength(1);
		await signUps!.record(leaving.userId);
		expect((await createPin(leaving, site.projectId, input)).status).toBe(201);
		const comment = await leaving.agent
			.post(`${pinPath(site.projectId, input.id)}/comments`)
			.send({ text: "Voltei lá e continua molhado." });
		expect(comment.status).toBe(201);
		const sent = newEmail();
		await invite(leaving, sent, "assistant", [site.projectId]);
		const token = tokenIn(
			mailTo({ mail: world.app.get(MemoryMailTransport) }, sent).at(-1)!,
		);
		expect((await lookupOk(world.server, token)).state).toBe("open");

		const res = await deleteAccount(leaving, PASSWORD);

		expect(res.status).toBe(204);
		expect(res.text).toBe("");
		expect(await accountExists(world.db, leaving.userId)).toBe(false);
		expect(
			await world.db
				.select()
				.from(session)
				.where(eq(session.userId, leaving.userId)),
		).toEqual([]);
		expect(
			await world.db
				.select()
				.from(account)
				.where(eq(account.userId, leaving.userId)),
		).toEqual([]);
		expect(
			await world.db
				.select()
				.from(member)
				.where(eq(member.userId, leaving.userId)),
		).toEqual([]);
		expect(
			await world.db
				.select()
				.from(projectMember)
				.where(eq(projectMember.userId, leaving.userId)),
		).toEqual([]);

		const kept = await world.db.query.pin.findFirst({
			where: eq(pin.id, input.id),
		});
		expect(kept?.createdBy).toBeNull();
		const events = await world.db
			.select()
			.from(pinEvent)
			.where(eq(pinEvent.pinId, input.id));
		expect(events.length).toBeGreaterThan(0);
		expect(events.every((event) => event.authorId === null)).toBe(true);
		const history = await world.manager.agent.get(
			`${pinPath(site.projectId, input.id)}/events`,
		);
		expect(history.status).toBe(200);
		const lines = pinEventListSchema.parse(history.body).items;
		expect(lines.length).toBeGreaterThan(0);
		expect(lines.every((line) => line.authorName === null)).toBe(true);

		const cleared = (res.headers["set-cookie"] as unknown as string[]).map(
			(line) => line.split("=")[0],
		);
		expect(cleared).toEqual(
			expect.arrayContaining([
				"better-auth.session_token",
				"better-auth.session_data",
			]),
		);
		expect((await leaving.agent.get("/api/auth/get-session")).body).toBeNull();
		const signIn = await request(world.server)
			.post("/api/auth/sign-in/email")
			.send({ email: leaving.email, password: PASSWORD });
		expect(signIn.status).toBe(401);
		expect((await lookupOk(world.server, token)).state).toBe("expired");
	});

	test("lets a person with no organization delete the account, and the same e-mail signs up again as a new account", async () => {
		const alone = await createAccount(world.server, "Sem Construtora");

		const res = await deleteAccount(alone, PASSWORD);
		const again = await createAccount(
			world.server,
			"Volta Depois",
			alone.email,
		);
		await signUps!.record(again.userId);

		expect(res.status).toBe(204);
		expect(await accountExists(world.db, alone.userId)).toBe(false);
		expect(again.userId).not.toBe(alone.userId);
	});

	test("answers 401 with no session and 400 for a body without a password or with an empty one", async () => {
		const person = await createAccount(world.server, "Corpo Torto");
		await signUps!.record(person.userId);

		expectProblem(
			await request(world.server).post(DELETION).send({ password: PASSWORD }),
			401,
			"UNAUTHORIZED",
		);
		expectProblem(
			await person.agent.post(DELETION).send({}),
			400,
			"VALIDATION_FAILED",
		);
		expectProblem(
			await person.agent.post(DELETION).send({ password: "" }),
			400,
			"VALIDATION_FAILED",
		);
		expect(await accountExists(world.db, person.userId)).toBe(true);
	});

	test("answers 401 when the session is gone but its cookie cache still passes, and on a repeated request", async () => {
		const person = await createAccount(world.server, "Sessão Velha");
		await signUps!.record(person.userId);
		await world.db.delete(session).where(eq(session.userId, person.userId));

		expectProblem(await deleteAccount(person, PASSWORD), 401, "UNAUTHORIZED");

		const twice = await createAccount(world.server, "Toque Duplo");
		const signIn = await request(world.server)
			.post("/api/auth/sign-in/email")
			.send({ email: twice.email, password: PASSWORD });
		const cookies = (signIn.headers["set-cookie"] as unknown as string[]).map(
			(line) => line.split(";")[0] ?? "",
		);
		const tap = () =>
			request(world.server)
				.post(DELETION)
				.set("Cookie", cookies)
				.send({ password: PASSWORD });

		expect((await tap()).status).toBe(204);
		expectProblem(await tap(), 401, "UNAUTHORIZED");
	});

	test("refuses a platform admin", async () => {
		const platform = await createAccount(world.server, "Super Admin");
		await signUps!.record(platform.userId);
		await world.db
			.update(user)
			.set({ isPlatformAdmin: true })
			.where(eq(user.id, platform.userId));

		expectProblem(await deleteAccount(platform, PASSWORD), 403, "FORBIDDEN");
		expect(await accountExists(world.db, platform.userId)).toBe(true);
	});
});
