import { randomBytes, randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	ACCOUNT_ALREADY_EXISTS,
	INVITATION_NOT_OPEN,
	problemDetailsSchema,
	projectListSchema,
} from "@bluprint/shared";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import request from "supertest";
import {
	accountsWith,
	inviteeAccount,
	membershipsOf,
	NEW_PASSWORD,
	namedProject,
	projectLinksOf,
	SIGN_UP,
	sendInvitation,
	signUpRequest,
} from "../../../test/invitation-acceptance-support";
import { SUPERTEST_CONNECTS_TO } from "../../../test/boot-app";
import {
	actOk,
	backdateSend,
	invitationRow,
	newEmail,
	useInvitationWorld,
} from "../../../test/invitations-support";
import { expectProblem } from "../../../test/people-support";
import { deliverProject, link } from "../../../test/project-team-support";
import { account, license, organization, session } from "../../db/schema";
import type { Env } from "../../lib/env";
import { InviteeAccounts } from "./invitee-accounts";

const world = useInvitationWorld({
	ana: { name: "Ana Lima", seat: "founder" },
	carla: { name: "Carla Mendes", seat: "manager" },
	rafael: { name: "Rafael Souza", seat: "manager" },
});

let server: Server;
let aurora: string;
let jardins: string;

beforeAll(async () => {
	server = world.app.getHttpServer() as Server;
	aurora = await namedProject(world.people.ana, "Residencial Aurora");
	jardins = await namedProject(world.people.ana, "Edifício Jardins");
	await link(world.db, aurora, [[world.people.carla, "manager"]]);
	await link(world.db, jardins, [[world.people.rafael, "manager"]]);
});

afterEach(() => {
	jest.restoreAllMocks();
});

async function signedUp(email: string, token: string, name = "Maria Souza") {
	const res = await signUpRequest(server, { token, name });
	expect(res.status).toBe(204);
	const [created] = await accountsWith(world.db, email);
	await world.removeAfterAll(created!.id);
	return { res, account: created! };
}

async function managerAndAssistantInvitation(email: string) {
	await sendInvitation(world, world.people.ana, email, "assistant", [aurora]);
	return sendInvitation(world, world.people.ana, email, "manager", [jardins]);
}

describe("POST /api/invitations/sign-up creates the account and accepts", () => {
	test("the answer signs the person in, and the next request sees each project with its own role", async () => {
		const email = newEmail();
		const { token } = await managerAndAssistantInvitation(email);

		const { res } = await signedUp(email, token);
		const agent = request.agent(server);
		agent.jar.setCookies(
			res.headers["set-cookie"] as unknown as string[],
			SUPERTEST_CONNECTS_TO,
			"/",
		);
		const projects = await agent.get("/api/projects");

		expect(res.body).toEqual({});
		expect(projects.status).toBe(200);
		expect(
			projectListSchema
				.parse(projects.body)
				.items.map(({ name, role }) => ({ name, role }))
				.sort((a, b) => a.name.localeCompare(b.name)),
		).toEqual([
			{ name: "Edifício Jardins", role: "manager" },
			{ name: "Residencial Aurora", role: "assistant" },
		]);
	});

	test("the account joins the organization with the invitation's role, proves its e-mail and spends the invitation", async () => {
		const email = newEmail();
		const { id, token } = await managerAndAssistantInvitation(email);

		const { account: created } = await signedUp(email, token);

		expect(created.emailVerified).toBe(true);
		expect(await membershipsOf(world.db, created.id)).toEqual([
			{ organizationId: world.organizationId, role: "manager" },
		]);
		expect(await projectLinksOf(world.db, created.id)).toEqual(
			[
				{ projectId: aurora, role: "assistant", addedBy: null },
				{ projectId: jardins, role: "manager", addedBy: null },
			].sort((a, b) => (a.projectId < b.projectId ? -1 : 1)),
		);
		expect((await invitationRow(world.db, id)).status).toBe("accepted");
	});

	test("the account gets no organization or license of its own", async () => {
		const email = newEmail();
		const name = `Maria Souza ${randomUUID()}`;
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);

		await signedUp(email, token, name);

		expect(
			await world.db
				.select({ id: organization.id })
				.from(organization)
				.where(eq(organization.name, name)),
		).toEqual([]);
		expect(
			await world.db
				.select({ id: license.id })
				.from(license)
				.where(eq(license.organizationId, world.organizationId)),
		).toHaveLength(1);
	});

	test("an admin invitation joins as admin and links no project, even one merged over a manager's invitation with a project", async () => {
		const email = newEmail();
		await sendInvitation(world, world.people.carla, email, "assistant", [
			aurora,
		]);
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"admin",
		);

		const { account: created } = await signedUp(email, token);

		expect(await membershipsOf(world.db, created.id)).toEqual([
			{ organizationId: world.organizationId, role: "admin" },
		]);
		expect(await projectLinksOf(world.db, created.id)).toEqual([]);
	});

	test("a project delivered after the invitation and a project cancelled off it are skipped", async () => {
		const email = newEmail();
		const torre = await namedProject(world.people.ana, "Torre Norte");
		const { id } = await sendInvitation(
			world,
			world.people.carla,
			email,
			"assistant",
			[aurora],
		);
		await sendInvitation(world, world.people.rafael, email, "assistant", [
			jardins,
		]);
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[torre],
		);
		await actOk(world.people.carla, id, "cancel");
		await deliverProject(world.people.ana, torre);

		const { account: created } = await signedUp(email, token);

		expect(await projectLinksOf(world.db, created.id)).toEqual([
			{ projectId: jardins, role: "assistant", addedBy: null },
		]);
	});
});

describe("a refused sign-up leaves the invitation open and no account", () => {
	test.each([
		["curta", "PASSWORD_TOO_SHORT"],
		["prumo-nivel-esquadro-".repeat(4), "PASSWORD_TOO_LONG"],
		["bluprint123", "PASSWORD_TOO_GUESSABLE"],
	])("the password %j answers 400 %s", async (password, code) => {
		const email = newEmail();
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);

		expectProblem(await signUpRequest(server, { token, password }), 400, code);
		expect((await invitationRow(world.db, id)).status).toBe("pending");
		expect(await accountsWith(world.db, email)).toEqual([]);
	});

	test("a name under 3 characters once trimmed answers 400 VALIDATION_FAILED", async () => {
		const email = newEmail();
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);

		expectProblem(
			await signUpRequest(server, { token, name: "  Al  " }),
			400,
			"VALIDATION_FAILED",
		);
		expect((await invitationRow(world.db, id)).status).toBe("pending");
		expect(await accountsWith(world.db, email)).toEqual([]);
	});

	test("an e-mail that already has an account answers 409 ACCOUNT_ALREADY_EXISTS", async () => {
		const email = newEmail();
		const existing = await inviteeAccount(world, "Bia Nunes", email);
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);

		expectProblem(
			await signUpRequest(server, { token }),
			409,
			ACCOUNT_ALREADY_EXISTS,
		);
		expect((await invitationRow(world.db, id)).status).toBe("pending");
		expect(await accountsWith(world.db, email)).toEqual([
			{ id: existing.userId, emailVerified: false },
		]);
	});

	test("a cancelled invitation and an unknown link answer 409 INVITATION_NOT_OPEN", async () => {
		const email = newEmail();
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		await actOk(world.people.ana, id, "cancel");

		expectProblem(
			await signUpRequest(server, { token }),
			409,
			INVITATION_NOT_OPEN,
		);
		expectProblem(
			await signUpRequest(server, {
				token: randomBytes(32).toString("base64url"),
			}),
			409,
			INVITATION_NOT_OPEN,
		);
		expect(await accountsWith(world.db, email)).toEqual([]);
	});
});

describe("sign-ups that race", () => {
	test("two sign-ups at once leave one account: one passes, the other answers 409", async () => {
		const email = newEmail();
		const { token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);

		const answers = await Promise.all([
			signUpRequest(server, { token }),
			signUpRequest(server, { token }),
		]);
		const accounts = await accountsWith(world.db, email);
		await Promise.all(accounts.map(({ id }) => world.removeAfterAll(id)));

		const statuses = answers.map(({ status }) => status).sort();
		const refused = answers.find(({ status }) => status === 409);
		expect(statuses).toEqual([204, 409]);
		expect([ACCOUNT_ALREADY_EXISTS, INVITATION_NOT_OPEN]).toContain(
			problemDetailsSchema.parse(refused?.body).code,
		);
		expect(accounts).toHaveLength(1);
	});

	test.each(["cancel", "resend"] as const)(
		"an invitation that a %s changes while the account is created answers 409 INVITATION_NOT_OPEN and the account is deleted",
		async (action) => {
			const email = newEmail();
			const { id, token } = await sendInvitation(
				world,
				world.people.ana,
				email,
				"assistant",
				[aurora],
			);
			await backdateSend(world.db, id);
			const accounts = world.app.get(InviteeAccounts);
			const create = accounts.create.bind(accounts);
			let createdId = "";
			jest.spyOn(accounts, "create").mockImplementationOnce(async (body) => {
				const created = await create(body);
				createdId = created.userId;
				await actOk(world.people.ana, id, action);
				return created;
			});

			const res = await signUpRequest(server, { token });

			expectProblem(res, 409, INVITATION_NOT_OPEN);
			expect(createdId).not.toBe("");
			expect(await accountsWith(world.db, email)).toEqual([]);
			expect(
				await world.db
					.select({ id: session.id })
					.from(session)
					.where(eq(session.userId, createdId)),
			).toEqual([]);
			expect(
				await world.db
					.select({ id: account.id })
					.from(account)
					.where(eq(account.userId, createdId)),
			).toEqual([]);
		},
	);
});

describe("a sign-up sent from another site", () => {
	function signUpFrom(
		headers: Record<string, string>,
		token: string,
		type: "json" | "form",
	) {
		return request(server)
			.post(SIGN_UP)
			.set(headers)
			.type(type)
			.send({ token, name: "Maria Souza", password: NEW_PASSWORD });
	}

	async function openInvitation() {
		const email = newEmail();
		const { id, token } = await sendInvitation(
			world,
			world.people.ana,
			email,
			"assistant",
			[aurora],
		);
		return { email, id, token };
	}

	test.each([
		[
			"an HTML form posted from another site",
			{ Origin: "https://evil.example.com" },
			"form",
		],
		[
			"a cross-site navigation with no Origin",
			{ "Sec-Fetch-Site": "cross-site", "Sec-Fetch-Mode": "navigate" },
			"form",
		],
		["a sandboxed frame's null Origin", { Origin: "null" }, "form"],
		[
			"a script on another site",
			{ Origin: "https://evil.example.com", "Sec-Fetch-Site": "cross-site" },
			"json",
		],
	] as const)(
		"%s answers 403 INVALID_ORIGIN, sets no session and leaves the invitation open",
		async (_from, headers, type) => {
			const { email, id, token } = await openInvitation();

			const res = await signUpFrom(headers, token, type);

			expectProblem(res, 403, "INVALID_ORIGIN");
			expect(res.headers["set-cookie"]).toBeUndefined();
			expect((await invitationRow(world.db, id)).status).toBe("pending");
			expect(await accountsWith(world.db, email)).toEqual([]);
		},
	);

	test("the app's own origin passes", async () => {
		const { email, token } = await openInvitation();
		const appOrigin = new URL(
			world.app
				.get<ConfigService<Env, true>>(ConfigService)
				.get("CORS_ORIGIN", { infer: true }),
		).origin;

		const res = await signUpFrom(
			{ Origin: appOrigin, "Sec-Fetch-Site": "same-origin" },
			token,
			"json",
		);
		const accounts = await accountsWith(world.db, email);
		await Promise.all(accounts.map(({ id }) => world.removeAfterAll(id)));

		expect(res.status).toBe(204);
		expect(accounts).toHaveLength(1);
	});
});
