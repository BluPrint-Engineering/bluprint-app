import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	type NewLocation,
	problemDetailsSchema,
	projectUnitsBalanceSchema,
	type Structure,
	structureSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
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

export const floorNames = (structure: Structure) =>
	structure.towers[0]!.floors.map((floor) => floor.name);

export const unitNames = (structure: Structure) =>
	structure.towers[0]!.floors[0]!.units.map((unit) => unit.name);

export const entry = (
	parentId: string | null,
	type: NewLocation["type"],
	name: string,
	position = 0,
): NewLocation => ({ id: randomUUID(), parentId, type, name, position });

export function building({
	towerName = "Torre A",
	towerPosition = 0,
	floors = 2,
	unitsPerFloor = 2,
}: {
	towerName?: string;
	towerPosition?: number;
	floors?: number;
	unitsPerFloor?: number;
} = {}) {
	const tower = entry(null, "tower", towerName, towerPosition);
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

export async function readStructure(projectId: string) {
	const res = await admin.agent.get(structurePath(projectId));
	return structureSchema.parse(res.body);
}

export const locationPath = (projectId: string, locationId: string) =>
	`/api/projects/${projectId}/locations/${locationId}`;

export async function twoTowers(projectId: string) {
	const a = building({ towerName: "Torre A", floors: 2, unitsPerFloor: 2 });
	const b = building({
		towerName: "Torre B",
		towerPosition: 1,
		floors: 2,
		unitsPerFloor: 2,
	});
	const hall = entry(a.tower.id, "common_area", "Salão de festas", 2);
	const guarita = entry(null, "common_area", "Guarita", 2);
	const res = await create(manager, projectId, [
		...a.locations,
		...b.locations,
		hall,
		guarita,
	]);
	expect(res.status).toBe(201);
	const byName = (name: string, type: NewLocation["type"], parent?: string) =>
		[...a.locations, ...b.locations, hall, guarita].find(
			(row) =>
				row.name === name &&
				row.type === type &&
				(parent === undefined || row.parentId === parent),
		)!;
	return { a, b, hall, guarita, byName };
}

export async function ninthFloor(
	projectId: string,
	names = ["901", "902", "903", "904"],
) {
	const tower = entry(null, "tower", "Torre A");
	const floor = entry(tower.id, "floor", "9º andar");
	const units = names.map((name, at) => entry(floor.id, "unit", name, at));
	expect(
		(await create(manager, projectId, [tower, floor, ...units])).status,
	).toBe(201);
	return { floor, units };
}

export function problemOf(body: unknown) {
	return problemDetailsSchema.parse(body);
}

export function remove(person: Person, projectId: string, locationId: string) {
	return person.agent.delete(locationPath(projectId, locationId));
}

export async function exists(locationId: string) {
	const rows = await db
		.select({ id: location.id })
		.from(location)
		.where(eq(location.id, locationId));
	return rows.length > 0;
}

export async function balanceOf(projectId: string) {
	const res = await admin.agent.get(`/api/projects/${projectId}/units`);
	return projectUnitsBalanceSchema.parse(res.body);
}

export function useRemoveLocationWorld() {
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
