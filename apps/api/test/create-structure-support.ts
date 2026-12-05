import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	locationDetailSchema,
	type NewLocation,
	type NewTypology,
	problemDetailsSchema,
	projectUnitsBalanceSchema,
	structureSchema,
	typologyListSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { project, projectMember, user } from "../src/db/schema";
import { location } from "../src/structure/location.entity";
import {
	joinOrganization,
	organizationOf,
	Person,
	signUp,
} from "./auth-support";

export let app: INestApplication;
export let server: Server;
export let db: Database;

export let admin: Person;
export let manager: Person;
export let assistant: Person;
export let unlinked: Person;
export let outsider: Person;
export let organizationId: string;

export const structurePath = (projectId: string) =>
	`/api/projects/${projectId}/structure`;

export async function newProject(
	reservedUnits: number,
	status: "active" | "delivered" = "active",
): Promise<string> {
	const [created] = await db
		.insert(project)
		.values({ organizationId, name: "Casa Moinhos", reservedUnits, status })
		.returning({ id: project.id });
	await db.insert(projectMember).values([
		{ projectId: created!.id, userId: manager.userId, role: "manager" },
		{ projectId: created!.id, userId: assistant.userId, role: "assistant" },
	]);
	return created!.id;
}

export const entry = (
	parentId: string | null,
	type: NewLocation["type"],
	name: string,
	position = 0,
): NewLocation => ({ id: randomUUID(), parentId, type, name, position });

export function building({
	towerName = "Torre A",
	floors = 2,
	unitsPerFloor = 2,
}: { towerName?: string; floors?: number; unitsPerFloor?: number } = {}) {
	const tower = entry(null, "tower", towerName);
	const locations: NewLocation[] = [tower];
	for (let f = 1; f <= floors; f++) {
		const floor = entry(tower.id, "floor", `${f}º andar`, f - 1);
		locations.push(floor);
		for (let u = 1; u <= unitsPerFloor; u++) {
			locations.push(
				entry(floor.id, "unit", `${f}${String(u).padStart(2, "0")}`, u - 1),
			);
		}
	}
	return { tower, locations };
}

export async function create(
	person: Person,
	projectId: string,
	locations: NewLocation[],
) {
	return person.agent.post(structurePath(projectId)).send({ locations });
}

export async function createWith(
	person: Person,
	projectId: string,
	typologies: NewTypology[],
	locations: NewLocation[],
) {
	return person.agent
		.post(structurePath(projectId))
		.send({ typologies, locations });
}

export const typologyOf = (name: string, rooms: string[]): NewTypology => ({
	id: randomUUID(),
	name,
	locationType: "unit",
	rooms: rooms.map((room) => ({ id: randomUUID(), name: room })),
});

export const unitOf = (
	floorId: string,
	name: string,
	typologyId?: string,
	position = 0,
): NewLocation => ({
	...entry(floorId, "unit", name, position),
	...(typologyId !== undefined && { typologyId }),
});

export async function readLocation(projectId: string, locationId: string) {
	const res = await admin.agent.get(
		`/api/projects/${projectId}/locations/${locationId}`,
	);
	return locationDetailSchema.parse(res.body);
}

export async function readTypologies(projectId: string) {
	const res = await admin.agent.get(`/api/projects/${projectId}/typologies`);
	return typologyListSchema.parse(res.body).typologies;
}

export async function readStructure(projectId: string) {
	const res = await admin.agent.get(structurePath(projectId));
	return structureSchema.parse(res.body);
}

export async function readBalance(projectId: string) {
	const res = await admin.agent.get(`/api/projects/${projectId}/units`);
	return projectUnitsBalanceSchema.parse(res.body);
}

export async function countLocations(projectId: string) {
	return (
		await db.select().from(location).where(eq(location.projectId, projectId))
	).length;
}

export function problemOf(body: unknown) {
	return problemDetailsSchema.parse(body);
}

export function validationErrorsOf(res: request.Response) {
	expect(res.status).toBe(400);
	const problem = problemOf(res.body);
	expect(problem.code).toBe("VALIDATION_FAILED");
	return problem.errors;
}

export function refusedBy(pointer: string, detail: string) {
	return { pointer, code: "CUSTOM", detail };
}

export function refusedByLimit(
	pointer: string,
	code: "TOO_SMALL" | "TOO_BIG",
): unknown {
	const matcher: unknown = expect.objectContaining({ pointer, code });
	return matcher;
}

export function useCreateStructureWorld() {
	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);

		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);

		admin = await signUp(server, "Admin da Construtora");
		manager = await signUp(server, "Gerente Vinculada");
		assistant = await signUp(server, "Assistente Vinculado");
		unlinked = await signUp(server, "Gerente Sem Vínculo");
		outsider = await signUp(server, "Pessoa de Outra Construtora");

		organizationId = await organizationOf(db, admin.userId);
		await joinOrganization(db, manager, organizationId, "manager");
		await joinOrganization(db, assistant, organizationId, "assistant");
		await joinOrganization(db, unlinked, organizationId, "manager");
	});

	afterAll(async () => {
		for (const { userId } of [admin, manager, assistant, unlinked, outsider]) {
			await db.delete(user).where(eq(user.id, userId));
		}
		await app.close();
	});
}
