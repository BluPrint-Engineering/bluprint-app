import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq, inArray } from "drizzle-orm";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { organization, project, projectMember, user } from "../src/db/schema";
import { location } from "../src/structure/location.entity";
import { droppedRoom, room } from "../src/structure/rooms/room.entity";
import {
	typology,
	typologyRoom,
} from "../src/structure/typologies/typology.entity";
import {
	joinOrganization,
	organizationOf,
	Person,
	signUp,
} from "./auth-support";

export const anyId = expect.any(String) as string;

export let app: INestApplication;
export let server: Server;
export let db: Database;

export let admin: Person;
export let manager: Person;
export let assistant: Person;
export let unlinked: Person;
export let outsider: Person;

export let projectId: string;
export let otherProjectId: string;
export let emptyProjectId: string;
export let outsiderProjectId: string;

export let towerA: string;
export let towerB: string;
export let ground: string;
export let ninth: string;
export let unit901: string;
export let unit902: string;
export let unit1001: string;
export let typeA: string;
export let typeB: string;
export let otherProjectType: string;
export let guarita: string;
export let salao: string;
export let hall: string;
export let otherProjectTower: string;

const organizationIds: string[] = [];

export const structurePath = (id: string) => `/api/projects/${id}/structure`;
export const locationPath = (id: string, locationId: string) =>
	`/api/projects/${id}/locations/${locationId}`;
export const typologiesPath = (id: string) => `/api/projects/${id}/typologies`;

export async function insert(
	values: {
		projectId: string;
		parentId?: string | null;
		type: "tower" | "floor" | "unit" | "common_area";
		name: string;
		position: number;
	}[],
) {
	return db.insert(location).values(values).returning({ id: location.id });
}

export function useStructureWorld() {
	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);

		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);

		admin = await signUp(server, "Admin da Construtora");
		const organizationId = await organizationOf(db, admin.userId);
		organizationIds.push(organizationId);
		manager = await signUp(server, "Gerente Vinculada");
		assistant = await signUp(server, "Assistente Vinculado");
		unlinked = await signUp(server, "Gerente Sem Vínculo");
		outsider = await signUp(server, "Pessoa de Outra Construtora");
		const outsiderOrganizationId = await organizationOf(db, outsider.userId);
		organizationIds.push(outsiderOrganizationId);

		await joinOrganization(db, manager, organizationId, "manager");
		await joinOrganization(db, assistant, organizationId, "assistant");
		await joinOrganization(db, unlinked, organizationId, "manager");

		const projects = await db
			.insert(project)
			.values([
				{ organizationId, name: "Casa Moinhos", reservedUnits: 600 },
				{ organizationId, name: "Torre Ipê", reservedUnits: 10 },
				{ organizationId, name: "Galpão Sul" },
			])
			.returning({ id: project.id });
		projectId = projects[0]!.id;
		otherProjectId = projects[1]!.id;
		emptyProjectId = projects[2]!.id;

		await db.insert(projectMember).values([
			{ projectId, userId: manager.userId, role: "manager" },
			{ projectId, userId: assistant.userId, role: "assistant" },
			{ projectId: otherProjectId, userId: manager.userId, role: "manager" },
		]);

		const [outsiderProject] = await db
			.insert(project)
			.values({
				organizationId: outsiderOrganizationId,
				name: "Casa Moinhos",
			})
			.returning({ id: project.id });
		outsiderProjectId = outsiderProject!.id;

		const towers = await insert([
			{ projectId, type: "tower", name: "Torre A", position: 0 },
			{ projectId, type: "tower", name: "Torre B", position: 1 },
			{ projectId, type: "common_area", name: "Guarita", position: 0 },
		]);
		towerA = towers[0]!.id;
		towerB = towers[1]!.id;
		guarita = towers[2]!.id;

		const floors = await insert([
			{
				projectId,
				parentId: towerA,
				type: "floor",
				name: "Térreo",
				position: 0,
			},
			{
				projectId,
				parentId: towerA,
				type: "floor",
				name: "9º andar",
				position: 1,
			},
			{
				projectId,
				parentId: towerA,
				type: "floor",
				name: "10º andar",
				position: 2,
			},
		]);
		ground = floors[0]!.id;
		ninth = floors[1]!.id;
		const tenth = floors[2]!.id;

		const inside = await insert([
			{
				projectId,
				parentId: towerA,
				type: "common_area",
				name: "Salão de festas",
				position: 2,
			},
			{
				projectId,
				parentId: ground,
				type: "common_area",
				name: "Hall de entrada",
				position: 0,
			},
			{ projectId, parentId: ninth, type: "unit", name: "902", position: 1 },
			{ projectId, parentId: tenth, type: "unit", name: "1001", position: 0 },
			{ projectId, parentId: ninth, type: "unit", name: "901", position: 0 },
			{
				projectId,
				parentId: ninth,
				type: "common_area",
				name: "Hall",
				position: 2,
			},
		]);
		salao = inside[0]!.id;
		unit902 = inside[2]!.id;
		unit1001 = inside[3]!.id;
		unit901 = inside[4]!.id;
		hall = inside[5]!.id;

		const types = await db
			.insert(typology)
			.values([
				{ projectId, name: "Tipologia A", locationType: "unit" },
				{ projectId, name: "Tipologia B", locationType: "unit" },
				{
					projectId: otherProjectId,
					name: "Tipologia A",
					locationType: "unit",
				},
			])
			.returning({ id: typology.id });
		typeA = types[0]!.id;
		typeB = types[1]!.id;
		otherProjectType = types[2]!.id;

		const typeARooms = await db
			.insert(typologyRoom)
			.values([
				{ typologyId: typeA, name: "Sala", position: 0 },
				{ typologyId: typeA, name: "Cozinha", position: 1 },
				{ typologyId: typeA, name: "Sacada", position: 2 },
			])
			.returning({ id: typologyRoom.id });
		await db.insert(typologyRoom).values([
			{ typologyId: typeB, name: "Sala", position: 0 },
			{ typologyId: typeB, name: "Suíte", position: 1 },
			{ typologyId: otherProjectType, name: "Sala", position: 0 },
		]);
		const [sala, cozinha, sacada] = typeARooms.map((typeRoom) => typeRoom.id);

		await db
			.update(location)
			.set({ typologyId: typeA })
			.where(eq(location.id, unit901));
		await db
			.update(location)
			.set({ typologyId: typeA })
			.where(eq(location.id, unit902));
		await db.insert(room).values([
			{ locationId: unit901, name: "Home office", position: 0 },
			{
				locationId: unit901,
				name: "Copa",
				position: 7,
				typologyRoomId: cozinha!,
				renamed: true,
			},
			{ locationId: unit901, name: "Sala", position: 9, typologyRoomId: sala! },
			{ locationId: unit902, name: "Sala", position: 0, typologyRoomId: sala! },
			{
				locationId: unit902,
				name: "Cozinha",
				position: 1,
				typologyRoomId: cozinha!,
			},
			{
				locationId: unit902,
				name: "Sacada",
				position: 2,
				typologyRoomId: sacada!,
			},
			{ locationId: unit1001, name: "Quarto", position: 0 },
			{ locationId: salao, name: "Cozinha", position: 0 },
			{ locationId: salao, name: "Banheiro", position: 1 },
		]);
		await db
			.insert(droppedRoom)
			.values({ locationId: unit901, typologyRoomId: sacada! });

		const [other] = await insert([
			{
				projectId: otherProjectId,
				type: "tower",
				name: "Torre A",
				position: 0,
			},
		]);
		otherProjectTower = other!.id;
	});

	afterAll(async () => {
		try {
			try {
				if (organizationIds.length > 0) {
					await db
						.delete(organization)
						.where(inArray(organization.id, organizationIds));
				}
			} finally {
				const userIds = [admin, manager, assistant, unlinked, outsider].flatMap(
					(person: Person | undefined) => (person ? [person.userId] : []),
				);
				if (userIds.length > 0) {
					await db.delete(user).where(inArray(user.id, userIds));
				}
			}
		} finally {
			await app.close();
		}
	});
}
