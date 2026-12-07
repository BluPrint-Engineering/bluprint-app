import { Server } from "node:http";
import {
	type LocationDetail,
	locationDetailSchema,
	problemDetailsSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { project, projectMember } from "../src/db/schema";
import { location } from "../src/structure/location.entity";
import { room } from "../src/structure/rooms/room.entity";
import {
	typology,
	typologyRoom,
} from "../src/structure/typologies/typology.entity";
import {
	joinOrganization,
	organizationOf,
	Person,
	SignUps,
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

export interface World {
	projectId: string;
	tower: string;
	floor: string;
	unitA1: string;
	unitA2: string;
	unitBare: string;
	area: string;
	typeA: string;
	typeB: string;
	typeARooms: { sala: string; cozinha: string; sacada: string };
}

export async function world(
	status: "active" | "delivered" = "active",
): Promise<World> {
	const [created] = await db
		.insert(project)
		.values({ organizationId, name: "Casa Moinhos", reservedUnits: 50, status })
		.returning({ id: project.id });
	const projectId = created!.id;
	await db.insert(projectMember).values([
		{ projectId, userId: manager.userId, role: "manager" },
		{ projectId, userId: assistant.userId, role: "assistant" },
	]);

	const [tower] = await db
		.insert(location)
		.values({ projectId, type: "tower", name: "Torre A", position: 0 })
		.returning({ id: location.id });
	const [floor] = await db
		.insert(location)
		.values({
			projectId,
			parentId: tower!.id,
			type: "floor",
			name: "9º andar",
			position: 0,
		})
		.returning({ id: location.id });

	const types = await db
		.insert(typology)
		.values([
			{ projectId, name: "Tipologia A", locationType: "unit" },
			{ projectId, name: "Tipologia B", locationType: "unit" },
		])
		.returning({ id: typology.id });
	const [typeA, typeB] = types.map((type) => type.id) as [string, string];
	const typeRooms = await db
		.insert(typologyRoom)
		.values([
			{ typologyId: typeA, name: "Sala", position: 0 },
			{ typologyId: typeA, name: "Cozinha", position: 1 },
			{ typologyId: typeA, name: "Sacada", position: 2 },
			{ typologyId: typeB, name: "Sala", position: 0 },
			{ typologyId: typeB, name: "Suíte", position: 1 },
		])
		.returning({ id: typologyRoom.id });
	const [sala, cozinha, sacada] = typeRooms.map((typeRoom) => typeRoom.id) as [
		string,
		string,
		string,
	];

	const units = await db
		.insert(location)
		.values([
			{
				projectId,
				parentId: floor!.id,
				type: "unit",
				name: "901",
				position: 0,
				typologyId: typeA,
			},
			{
				projectId,
				parentId: floor!.id,
				type: "unit",
				name: "902",
				position: 1,
				typologyId: typeA,
			},
			{
				projectId,
				parentId: floor!.id,
				type: "unit",
				name: "903",
				position: 2,
			},
			{
				projectId,
				parentId: tower!.id,
				type: "common_area",
				name: "Salão de festas",
				position: 1,
			},
		])
		.returning({ id: location.id });
	const [unitA1, unitA2, unitBare, area] = units.map((unit) => unit.id) as [
		string,
		string,
		string,
		string,
	];

	for (const unit of [unitA1, unitA2]) {
		await db.insert(room).values(
			[
				["Sala", sala],
				["Cozinha", cozinha],
				["Sacada", sacada],
			].map(([name, id], position) => ({
				locationId: unit,
				name: name!,
				position,
				typologyRoomId: id!,
			})),
		);
	}
	await db.insert(room).values([
		{ locationId: unitBare, name: "Quarto", position: 0 },
		{ locationId: unitBare, name: "Banheiro", position: 1 },
		{ locationId: area, name: "Cozinha", position: 0 },
	]);

	return {
		projectId,
		tower: tower!.id,
		floor: floor!.id,
		unitA1,
		unitA2,
		unitBare,
		area,
		typeA,
		typeB,
		typeARooms: { sala, cozinha, sacada },
	};
}

export const path = (w: World, rest: string) =>
	`/api/projects/${w.projectId}/${rest}`;

export const roomNames = (detail: LocationDetail) =>
	detail.rooms.map(({ name }) => name);

export async function detailOf(
	w: World,
	locationId: string,
): Promise<LocationDetail> {
	const res = await admin.agent.get(path(w, `locations/${locationId}`));
	return locationDetailSchema.parse(res.body);
}

export async function roomIdOf(w: World, locationId: string, name: string) {
	const found = (await detailOf(w, locationId)).rooms.find(
		(candidate) => candidate.name === name,
	);
	return found!.id;
}

export function problemOf(res: request.Response) {
	return problemDetailsSchema.parse(res.body);
}

export function useRoomsWorld() {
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
		unlinked = await signUps.add("Gerente Sem Vínculo");
		outsider = await signUps.add("Pessoa de Outra Construtora");

		organizationId = await organizationOf(db, admin.userId);
		await joinOrganization(db, manager, organizationId, "manager");
		await joinOrganization(db, assistant, organizationId, "assistant");
		await joinOrganization(db, unlinked, organizationId, "manager");
	});

	afterAll(async () => {
		try {
			await signUps?.removeAll();
		} finally {
			await app.close();
		}
	});
}
