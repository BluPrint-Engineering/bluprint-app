import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	type DefaultRole,
	type InvitationLookup,
	type InvitationSignUp,
	invitationLookupSchema,
	type MyInvitation,
	myInvitationListSchema,
} from "@bluprint/shared";
import { asc, eq } from "drizzle-orm";
import request from "supertest";
import type { Database } from "../src/db/database.module";
import { member, projectMember, user } from "../src/db/schema";
import { createAccount, type Person } from "./auth-support";
import {
	type InvitationWorld,
	invite,
	mailTo,
	tokenIn,
} from "./invitations-support";

export const LOOKUP = "/api/invitations/lookup";
export const SIGN_UP = "/api/invitations/sign-up";
export const MY_INVITATIONS = "/api/me/invitations";

export const NEW_PASSWORD = "prumo nivel esquadro";

export interface SentInvitation {
	id: string;
	token: string;
}

export async function sendInvitation(
	world: InvitationWorld<string>,
	inviter: Person,
	email: string,
	role: DefaultRole,
	projectIds: string[] = [],
): Promise<SentInvitation> {
	const { invitationId } = await invite(inviter, email, role, projectIds);
	const sent = mailTo(world, email);
	return { id: invitationId!, token: tokenIn(sent.at(-1)!) };
}

export async function namedProject(
	founder: Person,
	name: string,
): Promise<string> {
	const id = randomUUID();
	const res = await founder.agent
		.post("/api/projects")
		.send({ id, name, units: 1 });
	expect(res.status).toBe(201);
	return id;
}

export function lookupAs(client: Person | Server, token: string): request.Test {
	const agent = client instanceof Server ? request(client) : client.agent;
	return agent.post(LOOKUP).send({ token });
}

export async function lookupOk(
	client: Person | Server,
	token: string,
): Promise<InvitationLookup> {
	const res = await lookupAs(client, token);
	expect(res.status).toBe(200);
	return invitationLookupSchema.parse(res.body);
}

export function signUpRequest(
	server: Server,
	body: Partial<InvitationSignUp>,
): request.Test {
	return request(server)
		.post(SIGN_UP)
		.send({ name: "Maria Souza", password: NEW_PASSWORD, ...body });
}

export async function myInvitations(person: Person): Promise<MyInvitation[]> {
	const res = await person.agent.get(MY_INVITATIONS);
	expect(res.status).toBe(200);
	return myInvitationListSchema.parse(res.body).invitations;
}

export async function inviteeAccount(
	world: InvitationWorld<string>,
	name: string,
	email: string,
): Promise<Person> {
	const person = await createAccount(
		world.app.getHttpServer() as Server,
		name,
		email,
	);
	await world.removeAfterAll(person.userId);
	return person;
}

export async function accountsWith(db: Database, email: string) {
	return db
		.select({ id: user.id, emailVerified: user.emailVerified })
		.from(user)
		.where(eq(user.email, email));
}

export async function membershipsOf(db: Database, userId: string) {
	return db
		.select({ organizationId: member.organizationId, role: member.role })
		.from(member)
		.where(eq(member.userId, userId));
}

export async function projectLinksOf(db: Database, userId: string) {
	return db
		.select({
			projectId: projectMember.projectId,
			role: projectMember.role,
			addedBy: projectMember.addedBy,
		})
		.from(projectMember)
		.where(eq(projectMember.userId, userId))
		.orderBy(asc(projectMember.projectId));
}
