import {
	type EffectiveRole,
	type NewProject,
	newProjectListSchema,
	type ProjectStatus,
	type ProjectSummary,
	problemDetailsSchema,
	projectListSchema,
	type TeamAddition,
} from "@bluprint/shared";
import { asc, eq } from "drizzle-orm";
import type request from "supertest";
import { Database } from "../src/db/database.module";
import { organization, project, projectMember } from "../src/db/schema";
import { organizationOf, type Person } from "./auth-support";

export const TEAM_ADDITIONS = "/api/organization/team-additions";
export const NEW_PROJECTS = "/api/me/new-projects";

export async function insertProject(
	db: Database,
	founder: Person,
	name: string,
	status: ProjectStatus = "active",
): Promise<string> {
	const [created] = await db
		.insert(project)
		.values({
			organizationId: await organizationOf(db, founder.userId),
			name,
			status,
		})
		.returning({ id: project.id });
	return created!.id;
}

export function addToTeams(
	caller: Person,
	body: TeamAddition,
): Promise<request.Response> {
	return caller.agent.post(TEAM_ADDITIONS).send(body);
}

export async function added(
	caller: Person,
	people: [Person, EffectiveRole][],
	projectIds: string[],
): Promise<void> {
	const res = await addToTeams(caller, {
		people: people.map(([person, role]) => ({ userId: person.userId, role })),
		projectIds,
	});
	expect(res.status).toBe(200);
}

export function membershipsOf(
	db: Database,
	projectId: string,
): Promise<{ userId: string; role: EffectiveRole; addedBy: string | null }[]> {
	return db
		.select({
			userId: projectMember.userId,
			role: projectMember.role,
			addedBy: projectMember.addedBy,
		})
		.from(projectMember)
		.where(eq(projectMember.projectId, projectId))
		.orderBy(asc(projectMember.userId));
}

export async function leaveOrganization(
	db: Database,
	person: Person,
): Promise<void> {
	await db
		.delete(organization)
		.where(eq(organization.id, await organizationOf(db, person.userId)));
}

export function expectProblem(
	res: request.Response,
	status: number,
	code: string,
): void {
	expect(res.status).toBe(status);
	expect(problemDetailsSchema.parse(res.body).code).toBe(code);
}

export async function newProjectsOf(person: Person): Promise<NewProject[]> {
	const res = await person.agent.get(NEW_PROJECTS);
	expect(res.status).toBe(200);
	return newProjectListSchema.parse(res.body).projects;
}

export async function dismissNotice(person: Person): Promise<void> {
	const res = await person.agent.post(`${NEW_PROJECTS}/dismiss`);
	expect(res.status).toBe(204);
}

export async function projectsOf(
	person: Person,
	query = "",
): Promise<ProjectSummary[]> {
	const res = await person.agent.get(`/api/projects?pageSize=100&${query}`);
	expect(res.status).toBe(200);
	return projectListSchema.parse(res.body).items;
}

export async function openProject(
	person: Person,
	projectId: string,
): Promise<void> {
	const res = await person.agent.get(`/api/projects/${projectId}`);
	expect(res.status).toBe(200);
}
