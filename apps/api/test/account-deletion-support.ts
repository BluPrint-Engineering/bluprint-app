import { Server } from "node:http";
import { problemDetailsSchema } from "@bluprint/shared";
import { and, eq } from "drizzle-orm";
import request from "supertest";
import type { Database } from "../src/db/database.module";
import { member, user } from "../src/db/schema";
import { createAccount, type Person } from "./auth-support";

export const DELETION = "/api/me/deletion";

export const deleteAccount = (person: Person, password: string) =>
	person.agent.post(DELETION).send({ password });

export function expectProblem(
	res: request.Response,
	status: number,
	code: string,
): void {
	expect(res.status).toBe(status);
	expect(problemDetailsSchema.parse(res.body).code).toBe(code);
}

export async function accountExists(
	db: Database,
	userId: string,
): Promise<boolean> {
	const found = await db.query.user.findFirst({ where: eq(user.id, userId) });
	return found !== undefined;
}

export async function addAdminTo(
	server: Server,
	db: Database,
	organizationId: string,
	name: string,
): Promise<Person> {
	const person = await createAccount(server, name);
	await db
		.insert(member)
		.values({ organizationId, userId: person.userId, role: "admin" });
	return person;
}

export async function joinedAs(
	db: Database,
	userId: string,
	organizationId: string,
) {
	const found = await db.query.member.findFirst({
		where: and(
			eq(member.userId, userId),
			eq(member.organizationId, organizationId),
		),
	});
	return found?.role;
}
