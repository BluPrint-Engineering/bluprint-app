import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import {
	LOCATION_NOT_FOUND,
	PROJECT_NOT_FOUND,
	problemDetailsSchema,
	subtreeDisciplinesSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { configureApp, nestApplicationOptions } from "../../app";
import { AppModule } from "../../app.module";

const PASSWORD = "senha-de-obra-123";

type Agent = ReturnType<typeof request.agent>;
type Kind = "tower" | "floor" | "unit" | "common_area";
type Place =
	"Torre A" | "2º andar" | "201" | "202" | "Hall" | "Salão" | "Guarita";

interface Site {
	projectId: string;
	ids: Record<Place, string>;
	disciplines: Record<string, string>;
}

let app: INestApplication;
let server: Server;
let admin: Agent;
let outsider: Agent;

async function signUp(name: string): Promise<Agent> {
	const agent = request.agent(server);
	await agent
		.post("/api/auth/sign-up/email")
		.send({ email: `${randomUUID()}@example.com`, password: PASSWORD, name });
	return agent;
}

const entry = (
	parentId: string | null,
	type: Kind,
	name: Place,
	position: number,
) => ({ id: randomUUID(), parentId, type, name, position });

async function createSite(): Promise<Site> {
	const projectId = randomUUID();
	expect(
		(
			await admin
				.post("/api/projects")
				.send({ id: projectId, name: "Casa Moinhos", units: 10 })
		).status,
	).toBe(201);

	const tower = entry(null, "tower", "Torre A", 0);
	const floor = entry(tower.id, "floor", "2º andar", 0);
	const locations = [
		tower,
		floor,
		entry(floor.id, "unit", "201", 0),
		entry(floor.id, "unit", "202", 1),
		entry(floor.id, "common_area", "Hall", 2),
		entry(tower.id, "common_area", "Salão", 0),
		entry(null, "common_area", "Guarita", 1),
	];
	expect(
		(
			await admin
				.post(`/api/projects/${projectId}/structure`)
				.send({ locations })
		).status,
	).toBe(201);

	const disciplines: Record<string, string> = {};
	for (const [name, appliesEverywhere] of [
		["Pintura", true],
		["Piscina", false],
	] as const) {
		const id = randomUUID();
		expect(
			(
				await admin
					.post(`/api/projects/${projectId}/disciplines`)
					.send({ id, name, appliesEverywhere })
			).status,
		).toBe(201);
		disciplines[name] = id;
	}
	const catalog = await admin.get(`/api/projects/${projectId}/disciplines`);
	for (const { id, name } of (
		catalog.body as { items: { id: string; name: string }[] }
	).items) {
		disciplines[name] = id;
	}

	return {
		projectId,
		ids: Object.fromEntries(
			locations.map(({ name, id }) => [name, id]),
		) as Record<Place, string>,
		disciplines,
	};
}

async function turn(
	site: Site,
	place: Place,
	discipline: string,
	applies: boolean,
) {
	const res = await admin
		.put(
			`/api/projects/${site.projectId}/locations/${site.ids[place]}/disciplines/${site.disciplines[discipline]}`,
		)
		.send({ applies });
	expect(res.status).toBe(200);
}

const problemOf = (body: unknown) => problemDetailsSchema.parse(body);

const subtreePath = (projectId: string, locationId: string) =>
	`/api/projects/${projectId}/locations/${locationId}/subtree-disciplines`;

async function readWhere(
	site: Site,
	place: Place,
): Promise<Record<string, Place[]>> {
	const res = await admin.get(subtreePath(site.projectId, site.ids[place]));
	expect(res.status).toBe(200);
	const names = new Map(
		Object.entries(site.ids).map(([name, id]) => [id, name as Place]),
	);
	const disciplineNames = new Map(
		Object.entries(site.disciplines).map(([name, id]) => [id, name]),
	);
	const { disciplines } = subtreeDisciplinesSchema.parse(res.body);
	return Object.fromEntries(
		disciplines.map(({ id, locationIds }) => [
			disciplineNames.get(id)!,
			locationIds.map((locationId) => names.get(locationId)!).sort(),
		]),
	);
}

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = moduleRef.createNestApplication(nestApplicationOptions);
	configureApp(app);
	await app.init();
	server = app.getHttpServer() as Server;

	admin = await signUp("Admin da Construtora");
	outsider = await signUp("Pessoa de Outra Construtora");
});

afterAll(async () => {
	await app.close();
});

describe("GET /api/projects/:id/locations/:locationId/subtree-disciplines, what the batch dialog shows (ADR 0099)", () => {
	test("a tower lists, for each discipline in catalog order, the units and common areas under it where it applies, never the tower, its floors or a common area of the project", async () => {
		const site = await createSite();
		await turn(site, "201", "Pintura", false);
		await turn(site, "Salão", "Piscina", true);
		await turn(site, "Guarita", "Piscina", true);
		await turn(site, "2º andar", "Hidráulica", false);

		const res = await admin.get(
			subtreePath(site.projectId, site.ids["Torre A"]),
		);

		expect(
			subtreeDisciplinesSchema.parse(res.body).disciplines.map(({ id }) => id),
		).toEqual([
			site.disciplines["Hidráulica"],
			site.disciplines["Elétrica"],
			site.disciplines["Pintura"],
			site.disciplines["Piscina"],
		]);
		expect(await readWhere(site, "Torre A")).toEqual({
			Hidráulica: ["201", "202", "Hall", "Salão"],
			Elétrica: ["201", "202", "Hall", "Salão"],
			Pintura: ["202", "Hall", "Salão"],
			Piscina: ["Salão"],
		});
	});

	test("a floor reaches its units and common areas, and a unit reaches itself", async () => {
		const site = await createSite();
		await turn(site, "201", "Pintura", false);
		await turn(site, "202", "Hidráulica", false);
		await turn(site, "Salão", "Piscina", true);

		expect(await readWhere(site, "2º andar")).toEqual({
			Hidráulica: ["201", "Hall"],
			Elétrica: ["201", "202", "Hall"],
			Pintura: ["202", "Hall"],
			Piscina: [],
		});
		expect(await readWhere(site, "201")).toEqual({
			Hidráulica: ["201"],
			Elétrica: ["201"],
			Pintura: [],
			Piscina: [],
		});
	});

	test("answers 404 LOCATION_NOT_FOUND for a location that does not exist or sits in another project", async () => {
		const site = await createSite();
		const other = await createSite();

		const missing = await admin.get(subtreePath(site.projectId, randomUUID()));
		const elsewhere = await admin.get(
			subtreePath(site.projectId, other.ids["Torre A"]),
		);

		expect([missing.status, problemOf(missing.body).code]).toEqual([
			404,
			LOCATION_NOT_FOUND,
		]);
		expect([elsewhere.status, problemOf(elsewhere.body).code]).toEqual([
			404,
			LOCATION_NOT_FOUND,
		]);
	});

	test("answers 404 PROJECT_NOT_FOUND to someone who cannot see the project", async () => {
		const site = await createSite();

		const res = await outsider.get(
			subtreePath(site.projectId, site.ids["Torre A"]),
		);

		expect([res.status, problemOf(res.body).code]).toEqual([
			404,
			PROJECT_NOT_FOUND,
		]);
	});
});
