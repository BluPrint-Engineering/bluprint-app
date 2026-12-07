import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { locationDiscipline, projectMember } from "../src/db/schema";
import {
	joinOrganization,
	organizationOf,
	Person,
	SignUps,
} from "./auth-support";

export type Kind = "tower" | "floor" | "unit" | "common_area";
export type Entry = {
	id: string;
	parentId: string | null;
	type: Kind;
	name: string;
	position: number;
};
export type Row = Record<string, boolean>;
export type Table = Record<string, Row>;

export interface Site {
	projectId: string;
	ids: Record<string, string>;
}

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
		.send({ id, name: "Casa Moinhos", units: 20 });
	expect(res.status).toBe(201);
	await db.insert(projectMember).values([
		{ projectId: id, userId: manager.userId, role: "manager" },
		{ projectId: id, userId: assistant.userId, role: "assistant" },
	]);
	return id;
}

export const structurePath = (projectId: string) =>
	`/api/projects/${projectId}/structure`;
export const batchPath = (projectId: string) =>
	`/api/projects/${projectId}/discipline-batches`;

export async function createSite(): Promise<Site> {
	const projectId = await createProject();
	const ids: Record<string, string> = {};
	const locations: Entry[] = [];
	const add = (
		key: string,
		parent: string | null,
		type: Kind,
		name: string,
		position: number,
	) => {
		ids[key] = randomUUID();
		locations.push({
			id: ids[key],
			parentId: parent === null ? null : ids[parent]!,
			type,
			name,
			position,
		});
	};
	add("Torre A", null, "tower", "Torre A", 0);
	add("2º andar", "Torre A", "floor", "2º andar", 0);
	add("201", "2º andar", "unit", "201", 0);
	add("202", "2º andar", "unit", "202", 1);
	add("203", "2º andar", "unit", "203", 2);
	add("Hall", "2º andar", "common_area", "Hall do 2º andar", 3);
	add("3º andar", "Torre A", "floor", "3º andar", 1);
	add("301", "3º andar", "unit", "301", 0);
	add("Salão", "Torre A", "common_area", "Salão", 2);
	add("Garagem", null, "common_area", "Garagem", 0);
	add("Torre B", null, "tower", "Torre B", 1);
	add("1º andar B", "Torre B", "floor", "1º andar", 0);
	add("Vazio", "Torre B", "floor", "Térreo", 1);
	add("101 B", "1º andar B", "unit", "101", 0);
	add("Torre C", null, "tower", "Torre C", 2);
	const res = await admin.agent
		.post(structurePath(projectId))
		.send({ locations });
	expect(res.status).toBe(201);
	return { projectId, ids };
}

export async function addUnit(site: Site, parent: string, name: string) {
	const entry: Entry = {
		id: randomUUID(),
		parentId: site.ids[parent]!,
		type: "unit",
		name,
		position: 9,
	};
	const res = await admin.agent
		.post(structurePath(site.projectId))
		.send({ locations: [entry] });
	expect(res.status).toBe(201);
	site.ids[name] = entry.id;
	return entry.id;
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

export const LISTS = [
	"Torre A",
	"2º andar",
	"3º andar",
	"Torre B",
	"1º andar B",
	"Vazio",
	"Torre C",
];

export function untouched(site: Site, extras: string[]): Table {
	return Object.fromEntries(
		Object.keys(site.ids).map((place) => {
			const onLists = LISTS.includes(place);
			return [
				place,
				{
					Hidráulica: true,
					Elétrica: true,
					...Object.fromEntries(extras.map((name) => [name, !onLists])),
				},
			];
		}),
	);
}

export async function readTable(site: Site): Promise<Table> {
	const table: Table = {};
	for (const [place, id] of Object.entries(site.ids)) {
		const res = await admin.agent.get(
			`/api/projects/${site.projectId}/locations/${id}`,
		);
		expect(res.status).toBe(200);
		table[place] = Object.fromEntries(
			(
				res.body as { disciplines: { name: string; applies: boolean }[] }
			).disciplines.map(({ name, applies }) => [name, applies]),
		);
	}
	return table;
}

export function changed(table: Table, places: string[], row: Row): Table {
	return {
		...table,
		...Object.fromEntries(
			places.map((place) => [place, { ...table[place], ...row }]),
		),
	};
}

export const apply = (
	person: Person,
	projectId: string,
	body: Record<string, unknown>,
) => person.agent.post(batchPath(projectId)).send(body);

export const exceptionCount = async (projectId: string) =>
	(
		await db
			.select()
			.from(locationDiscipline)
			.where(eq(locationDiscipline.projectId, projectId))
	).length;

export const FLOOR_UNITS = ["201", "202", "203", "Hall"];
export const TOWER_A_PLACES = [...FLOOR_UNITS, "301", "Salão"];

export function useDisciplineBatchesWorld() {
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
