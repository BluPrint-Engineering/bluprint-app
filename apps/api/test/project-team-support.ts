import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	type EffectiveRole,
	type ProjectTeam,
	projectTeamSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { member, projectMember } from "../src/db/schema";
import {
	joinOrganization,
	organizationOf,
	type Person,
	SignUps,
} from "./auth-support";
import { bootApp } from "./boot-app";

export type Seat = "founder" | "admin" | EffectiveRole | "outsider";

export interface TeamWorld<K extends string> {
	db: Database;
	people: Record<K, Person>;
}

export const teamPath = (projectId: string, userId?: string) =>
	`/api/projects/${projectId}/team${userId === undefined ? "" : `/${encodeURIComponent(userId)}`}`;

export function useTeamWorld<K extends string>(
	seats: Record<K, { name: string; seat: Seat }>,
): TeamWorld<K> {
	const world = { people: {} } as TeamWorld<K>;
	let app: INestApplication | undefined;
	let signUps: SignUps | undefined;

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();
		app = await bootApp(moduleRef);
		world.db = app.get<Database>(DATABASE);
		signUps = new SignUps(app.getHttpServer() as Server, world.db);

		let organizationId = "";
		for (const [key, { name, seat }] of Object.entries(seats) as [
			K,
			{ name: string; seat: Seat },
		][]) {
			const person = await signUps.add(name);
			world.people[key] = person;
			if (seat === "founder") {
				organizationId = await organizationOf(world.db, person.userId);
			} else if (seat === "admin") {
				await joinOrganization(world.db, person, organizationId, "manager");
				await world.db
					.update(member)
					.set({ role: "admin" })
					.where(eq(member.userId, person.userId));
			} else if (seat !== "outsider") {
				await joinOrganization(world.db, person, organizationId, seat);
			}
		}
	});

	afterAll(async () => {
		try {
			await signUps?.removeAll();
		} finally {
			await app?.close();
		}
	});

	return world;
}

export async function createProject(founder: Person): Promise<string> {
	const id = randomUUID();
	const res = await founder.agent
		.post("/api/projects")
		.send({ id, name: "Residencial Aurora", units: 1 });
	expect(res.status).toBe(201);
	return id;
}

export async function deliverProject(
	founder: Person,
	projectId: string,
): Promise<void> {
	const res = await founder.agent.post(`/api/projects/${projectId}/delivery`);
	expect(res.status).toBe(200);
}

export async function link(
	db: Database,
	projectId: string,
	team: [Person, EffectiveRole][],
): Promise<void> {
	await db.insert(projectMember).values(
		team.map(([person, role]) => ({
			projectId,
			userId: person.userId,
			role,
		})),
	);
}

export async function teamOf(
	person: Person,
	projectId: string,
): Promise<ProjectTeam> {
	const res = await person.agent.get(teamPath(projectId));
	expect(res.status).toBe(200);
	return projectTeamSchema.parse(res.body);
}

export async function membershipsOf(
	db: Database,
	projectId: string,
): Promise<{ userId: string; role: EffectiveRole }[]> {
	return db
		.select({ userId: projectMember.userId, role: projectMember.role })
		.from(projectMember)
		.where(eq(projectMember.projectId, projectId));
}
