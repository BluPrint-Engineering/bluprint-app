import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { eq } from "drizzle-orm";
import request from "supertest";
import { Database } from "../src/db/database.module";
import { member, organization } from "../src/db/schema";

const SIGN_UP = "/api/auth/sign-up/email";

export const PASSWORD = "senha-de-obra-123";

export type Person = {
	userId: string;
	agent: ReturnType<typeof request.agent>;
};

export async function signUp(server: Server, name: string): Promise<Person> {
	const agent = request.agent(server);
	const res = await agent
		.post(SIGN_UP)
		.send({ email: `${randomUUID()}@example.com`, password: PASSWORD, name });
	return { userId: (res.body as { user: { id: string } }).user.id, agent };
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

// Sign-up gives everyone an organization of their own (ADR 0012); the person leaves it to hold one membership.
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
