import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	type CreateInvitations,
	createInvitationsResultSchema,
	type CreateInvitationsResult,
	type DefaultRole,
	type Invitation,
	invitationListSchema,
	invitationSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { asc, eq, sql } from "drizzle-orm";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { invitation, invitationProject, member } from "../src/db/schema";
import type { Env } from "../src/lib/env";
import type { MailMessage } from "../src/mail/mail-message";
import { MemoryMailTransport } from "../src/mail/transports/memory-mail-transport";
import {
	joinOrganization,
	organizationOf,
	type Person,
	SignUps,
} from "./auth-support";
import { bootApp } from "./boot-app";
import type { Seat } from "./project-team-support";

export const INVITATIONS = "/api/invitations";
export const ORGANIZATION_INVITATIONS = "/api/organization/invitations";

export const projectInvitationsPath = (projectId: string) =>
	`/api/projects/${projectId}/invitations`;

export interface InvitationWorld<K extends string> {
	app: INestApplication;
	db: Database;
	mail: MemoryMailTransport;
	appUrl: string;
	organizationId: string;
	people: Record<K, Person>;
	removeAfterAll(userId: string): Promise<void>;
}

async function seat(
	db: Database,
	person: Person,
	organizationId: string,
	role: Exclude<Seat, "founder" | "outsider">,
): Promise<void> {
	await joinOrganization(
		db,
		person,
		organizationId,
		role === "admin" ? "manager" : role,
	);
	if (role === "admin") {
		await db
			.update(member)
			.set({ role: "admin" })
			.where(eq(member.userId, person.userId));
	}
}

export function useInvitationWorld<K extends string>(
	seats: Record<K, { name: string; seat: Seat }>,
): InvitationWorld<K> {
	const world = { people: {} } as InvitationWorld<K>;
	let signUps: SignUps | undefined;

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();
		world.app = await bootApp(moduleRef);
		world.db = world.app.get<Database>(DATABASE);
		world.mail = world.app.get(MemoryMailTransport);
		world.appUrl = world.app
			.get<ConfigService<Env, true>>(ConfigService)
			.get("APP_URL", { infer: true });
		const suite = new SignUps(world.app.getHttpServer() as Server, world.db);
		signUps = suite;
		world.removeAfterAll = (userId) => suite.record(userId);

		for (const [key, { name, seat: kind }] of Object.entries(seats) as [
			K,
			{ name: string; seat: Seat },
		][]) {
			const person = await suite.add(name);
			world.people[key] = person;
			if (kind === "founder") {
				world.organizationId = await organizationOf(world.db, person.userId);
			} else if (kind !== "outsider") {
				await seat(world.db, person, world.organizationId, kind);
			}
		}
	});

	beforeEach(() => {
		world.mail.clear();
	});

	afterAll(async () => {
		try {
			await signUps?.removeAll();
		} finally {
			await world.app?.close();
		}
	});

	return world;
}

export function newEmail(): string {
	return `convidado-${randomUUID()}@example.com`;
}

export function inviteRequest(
	person: Person,
	body: {
		invitations: { email: string; role: DefaultRole }[];
		projectIds?: string[];
	},
) {
	return person.agent
		.post(INVITATIONS)
		.send({ projectIds: [], ...body } satisfies CreateInvitations);
}

export async function invite(
	person: Person,
	email: string,
	role: DefaultRole,
	projectIds: string[] = [],
): Promise<CreateInvitationsResult["results"][number]> {
	const res = await inviteRequest(person, {
		invitations: [{ email, role }],
		projectIds,
	});
	expect(res.status).toBe(200);
	return createInvitationsResultSchema.parse(res.body).results[0]!;
}

export async function act(
	person: Person,
	id: string,
	action: "resend" | "cancel" | "undo-cancel",
): Promise<request.Response> {
	return person.agent.post(`${INVITATIONS}/${id}/${action}`);
}

export async function actOk(
	person: Person,
	id: string,
	action: "resend" | "cancel" | "undo-cancel",
): Promise<Invitation> {
	const res = await act(person, id, action);
	expect(res.status).toBe(200);
	return invitationSchema.parse(res.body);
}

export async function listOf(
	person: Person,
	path: string,
): Promise<Invitation[]> {
	const res = await person.agent.get(path);
	expect(res.status).toBe(200);
	return invitationListSchema.parse(res.body).invitations;
}

export function mailTo(
	world: { mail: MemoryMailTransport },
	email: string,
): MailMessage[] {
	return world.mail.sent.filter(({ to }) => to === email);
}

export function tokenIn(message: MailMessage): string {
	const found = /\/invite\/([A-Za-z0-9_-]+)/.exec(message.text);
	return found![1]!;
}

export async function invitationRow(db: Database, id: string) {
	const found = await db.query.invitation.findFirst({
		where: eq(invitation.id, id),
	});
	return found!;
}

export async function projectRowsOf(db: Database, invitationId: string) {
	return db
		.select({
			projectId: invitationProject.projectId,
			role: invitationProject.role,
			invitedBy: invitationProject.invitedBy,
			cancelledAt: invitationProject.cancelledAt,
		})
		.from(invitationProject)
		.where(eq(invitationProject.invitationId, invitationId))
		.orderBy(asc(invitationProject.projectId));
}

export async function backdateSend(db: Database, id: string): Promise<void> {
	await db
		.update(invitation)
		.set({ sendStartedAt: sql`now() - interval '61 seconds'` })
		.where(eq(invitation.id, id));
}
