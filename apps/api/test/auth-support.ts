import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { eq, inArray } from "drizzle-orm";
import request from "supertest";
import { createAuth } from "../src/auth/auth";
import { DATABASE, Database } from "../src/db/database.module";
import { license, member, organization, user } from "../src/db/schema";
import { appOf, SUPERTEST_CONNECTS_TO } from "./boot-app";

type Auth = ReturnType<typeof createAuth>;

export const PASSWORD = "senha-de-obra-123";

const SIGN_UP_LICENSE_UNITS = 500;

export type Person = {
	userId: string;
	email: string;
	agent: ReturnType<typeof request.agent>;
};

export async function createAccount(
	server: Server,
	name: string,
	email = `${randomUUID()}@example.com`,
): Promise<Person> {
	const auth = appOf(server).get<AuthService<Auth>>(AuthService).instance;
	const { headers, response } = await auth.api.signUpEmail({
		body: { email, password: PASSWORD, name },
		returnHeaders: true,
	});
	const agent = request.agent(server);
	agent.jar.setCookies(headers.getSetCookie(), SUPERTEST_CONNECTS_TO, "/");
	return { userId: response.user.id, email, agent };
}

export async function signUp(server: Server, name: string): Promise<Person> {
	const person = await createAccount(server, name);
	const db = appOf(server).get<Database>(DATABASE);
	await db.transaction(async (tx) => {
		const [created] = await tx
			.insert(organization)
			.values({ name })
			.returning({ id: organization.id });
		await tx.insert(member).values({
			organizationId: created!.id,
			userId: person.userId,
			role: "admin",
		});
		await tx
			.insert(license)
			.values({ organizationId: created!.id, units: SIGN_UP_LICENSE_UNITS });
	});
	return person;
}

async function membershipOf(db: Database, userId: string) {
	return db.query.member.findFirst({ where: eq(member.userId, userId) });
}

export async function organizationOf(
	db: Database,
	userId: string,
): Promise<string> {
	const found = await membershipOf(db, userId);
	return found!.organizationId;
}

export class SignUps {
	private readonly userIds: string[] = [];
	private readonly organizationIds: string[] = [];

	constructor(
		private readonly server: Server,
		private readonly db: Database,
	) {}

	async add(name: string): Promise<Person> {
		const person = await signUp(this.server, name);
		await this.record(person.userId);
		return person;
	}

	async record(userId: string): Promise<void> {
		this.userIds.push(userId);
		const membership = await membershipOf(this.db, userId);
		if (membership) this.organizationIds.push(membership.organizationId);
	}

	async removeAll(): Promise<void> {
		try {
			if (this.organizationIds.length > 0) {
				await this.db
					.delete(organization)
					.where(inArray(organization.id, this.organizationIds));
			}
		} finally {
			if (this.userIds.length > 0) {
				await this.db.delete(user).where(inArray(user.id, this.userIds));
			}
		}
	}
}

export async function joinOrganization(
	db: Database,
	person: Person,
	organizationId: string,
	role: "manager" | "assistant",
) {
	await db
		.delete(organization)
		.where(eq(organization.id, await organizationOf(db, person.userId)));
	await db
		.insert(member)
		.values({ organizationId, userId: person.userId, role });
}
