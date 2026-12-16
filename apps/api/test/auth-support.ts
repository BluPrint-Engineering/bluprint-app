import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { eq, inArray } from "drizzle-orm";
import request from "supertest";
import { createAuth } from "../src/auth/auth";
import { Database } from "../src/db/database.module";
import { member, organization, user } from "../src/db/schema";
import { appOf, SUPERTEST_CONNECTS_TO } from "./boot-app";

type Auth = ReturnType<typeof createAuth>;

export const PASSWORD = "senha-de-obra-123";

export type Person = {
	userId: string;
	agent: ReturnType<typeof request.agent>;
};

export async function signUp(server: Server, name: string): Promise<Person> {
	const auth = appOf(server).get<AuthService<Auth>>(AuthService).instance;
	const { headers, response } = await auth.api.signUpEmail({
		body: { email: `${randomUUID()}@example.com`, password: PASSWORD, name },
		returnHeaders: true,
	});
	const agent = request.agent(server);
	agent.jar.setCookies(headers.getSetCookie(), SUPERTEST_CONNECTS_TO, "/");
	return { userId: response.user.id, agent };
}

export async function organizationOf(
	db: Database,
	userId: string,
): Promise<string> {
	const found = await db.query.member.findFirst({
		where: eq(member.userId, userId),
	});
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
		this.organizationIds.push(await organizationOf(this.db, userId));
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

// TODO(#11): sign-up gives everyone an organization of their own; leave it to hold one membership (ADR 0012)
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
