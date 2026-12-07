import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { projectMember } from "../src/db/schema";
import {
	joinOrganization,
	organizationOf,
	Person,
	SignUps,
} from "./auth-support";

export interface Listed {
	id: string;
	name: string;
	applies: boolean;
}

export interface Site {
	projectId: string;
	tower: string;
	floor: string;
	u201: string;
	u202: string;
	hall: string;
}

export type Place = "Torre A" | "2º andar" | "201" | "202" | "Hall" | "203";
export type Table = Record<Place, Record<string, boolean>>;

export let app: INestApplication;
export let server: Server;
export let db: Database;

export let admin: Person;
export let manager: Person;
export let assistant: Person;
export let outsider: Person;
export let organizationId: string;

export async function createProject(): Promise<string> {
	const id = randomUUID();
	const res = await admin.agent
		.post("/api/projects")
		.send({ id, name: "Casa Moinhos", units: 10 });
	expect(res.status).toBe(201);
	await db.insert(projectMember).values([
		{ projectId: id, userId: manager.userId, role: "manager" },
		{ projectId: id, userId: assistant.userId, role: "assistant" },
	]);
	return id;
}

export const structurePath = (projectId: string) =>
	`/api/projects/${projectId}/structure`;
export const locationPath = (projectId: string, locationId: string) =>
	`/api/projects/${projectId}/locations/${locationId}`;
export const togglePath = (
	projectId: string,
	locationId: string,
	disciplineId: string,
) => `${locationPath(projectId, locationId)}/disciplines/${disciplineId}`;

export type NewLocation = {
	id: string;
	parentId: string | null;
	type: "tower" | "floor" | "unit" | "common_area";
	name: string;
	position: number;
};

export const entry = (
	parentId: string | null,
	type: NewLocation["type"],
	name: string,
	position: number,
): NewLocation => ({ id: randomUUID(), parentId, type, name, position });

export async function createSite(): Promise<Site> {
	const projectId = await createProject();
	const tower = entry(null, "tower", "Torre A", 0);
	const floor = entry(tower.id, "floor", "2º andar", 0);
	const u201 = entry(floor.id, "unit", "201", 0);
	const u202 = entry(floor.id, "unit", "202", 1);
	const hall = entry(floor.id, "common_area", "Hall", 2);
	const res = await admin.agent
		.post(structurePath(projectId))
		.send({ locations: [tower, floor, u201, u202, hall] });
	expect(res.status).toBe(201);
	return {
		projectId,
		tower: tower.id,
		floor: floor.id,
		u201: u201.id,
		u202: u202.id,
		hall: hall.id,
	};
}

export async function addUnit(site: Site, name: string): Promise<string> {
	const unit = entry(site.floor, "unit", name, 3);
	const res = await admin.agent
		.post(structurePath(site.projectId))
		.send({ locations: [unit] });
	expect(res.status).toBe(201);
	return unit.id;
}

export async function createDiscipline(
	site: Site,
	name: string,
	appliesEverywhere: boolean,
): Promise<string> {
	const id = randomUUID();
	const res = await admin.agent
		.post(`/api/projects/${site.projectId}/disciplines`)
		.send({ id, name, appliesEverywhere });
	expect(res.status).toBe(201);
	return id;
}

export async function disciplineIdOf(
	projectId: string,
	name: string,
): Promise<string> {
	const res = await admin.agent.get(`/api/projects/${projectId}/disciplines`);
	const items = (res.body as { items: { id: string; name: string }[] }).items;
	return items.find((item) => item.name === name)!.id;
}

export async function readDisciplines(
	projectId: string,
	locationId: string,
	who: Person = admin,
): Promise<Listed[]> {
	const res = await who.agent.get(locationPath(projectId, locationId));
	expect(res.status).toBe(200);
	return (res.body as { disciplines: Listed[] }).disciplines;
}

export async function readTable(
	site: Site,
	extra: Partial<Record<Place, string>> = {},
): Promise<Partial<Table>> {
	const places: Record<string, string> = {
		"Torre A": site.tower,
		"2º andar": site.floor,
		"201": site.u201,
		"202": site.u202,
		Hall: site.hall,
		...extra,
	};
	const table: Record<string, Record<string, boolean>> = {};
	for (const [place, id] of Object.entries(places)) {
		table[place] = Object.fromEntries(
			(await readDisciplines(site.projectId, id)).map(({ name, applies }) => [
				name,
				applies,
			]),
		);
	}
	return table;
}

export const toggle = (
	person: Person,
	site: Site,
	locationId: string,
	disciplineId: string,
	applies: unknown,
) =>
	person.agent
		.put(togglePath(site.projectId, locationId, disciplineId))
		.send({ applies });

export const BASE_ONLY = { Hidráulica: true, Elétrica: true };

export function useLocationDisciplinesWorld() {
	let signUps: SignUps | undefined;

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);

		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);
		signUps = new SignUps(server, db);

		admin = await signUps.add("Admin da Construtora");
		manager = await signUps.add("Gerente Vinculada");
		assistant = await signUps.add("Assistente Vinculado");
		outsider = await signUps.add("Pessoa de Outra Construtora");

		organizationId = await organizationOf(db, admin.userId);
		await joinOrganization(db, manager, organizationId, "manager");
		await joinOrganization(db, assistant, organizationId, "assistant");
	});

	afterAll(async () => {
		try {
			await signUps?.removeAll();
		} finally {
			await app.close();
		}
	});
}
