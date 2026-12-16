import { Server } from "node:http";
import {
	type DefaultRole,
	type EffectiveRole,
	problemDetailsSchema,
	type ProjectStatus,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { member, project, projectMember, user } from "../src/db/schema";
import { SignUps } from "./auth-support";
import { bootApp } from "./boot-app";

export const PEOPLE = "/api/organization/people";

export let app: INestApplication;
export let server: Server;
export let db: Database;
export let signUps: SignUps;

export function usePeopleApp(): void {
	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);
		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);
		signUps = new SignUps(server, db);
	});

	afterAll(async () => {
		try {
			await signUps.removeAll();
		} finally {
			await app.close();
		}
	});
}

export async function insertProject(
	organizationId: string,
	name: string,
	status: ProjectStatus = "active",
): Promise<string> {
	const [created] = await db
		.insert(project)
		.values({ organizationId, name, status })
		.returning({ id: project.id });
	return created!.id;
}

export async function link(
	projectId: string,
	userId: string,
	role: EffectiveRole,
): Promise<void> {
	await db.insert(projectMember).values({ projectId, userId, role });
}

export async function emailOf(userId: string): Promise<string> {
	const found = await db.query.user.findFirst({
		columns: { email: true },
		where: eq(user.id, userId),
	});
	return found!.email;
}

export async function defaultRoleOf(
	userId: string,
): Promise<DefaultRole | undefined> {
	const found = await db.query.member.findFirst({
		columns: { role: true },
		where: eq(member.userId, userId),
	});
	return found?.role;
}

export async function makeAdmin(userId: string): Promise<void> {
	await db
		.update(member)
		.set({ role: "admin" })
		.where(eq(member.userId, userId));
}

export async function projectRolesOf(
	userId: string,
): Promise<{ projectId: string; role: EffectiveRole }[]> {
	return db
		.select({ projectId: projectMember.projectId, role: projectMember.role })
		.from(projectMember)
		.where(eq(projectMember.userId, userId))
		.orderBy(projectMember.projectId);
}

export function expectProblem(
	res: request.Response,
	status: number,
	code: string,
): void {
	expect(res.status).toBe(status);
	expect(problemDetailsSchema.parse(res.body).code).toBe(code);
}
