import { Server } from "node:http";
import {
	type LocationDetail,
	locationDetailSchema,
	problemDetailsSchema,
	type Typology,
	typologyListSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { and, eq } from "drizzle-orm";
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
	typeA: string;
	typeB: string;
	spare: string;
	rooms: { sala: string; cozinha: string; sacada: string; suite: string };
	plain: string;
	renamer: string;
	owner: string;
	typeBUnit: string;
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
			{ projectId, name: "Tipologia C", locationType: "unit" },
		])
		.returning({ id: typology.id });
	const [typeA, typeB, spare] = types.map((type) => type.id) as [
		string,
		string,
		string,
	];
	const typeRooms = await db
		.insert(typologyRoom)
		.values([
			{ typologyId: typeA, name: "Sala", position: 0 },
			{ typologyId: typeA, name: "Cozinha", position: 1 },
			{ typologyId: typeA, name: "Sacada", position: 2 },
			{ typologyId: typeB, name: "Suíte", position: 0 },
		])
		.returning({ id: typologyRoom.id });
	const [sala, cozinha, sacada, suite] = typeRooms.map(({ id }) => id) as [
		string,
		string,
		string,
		string,
	];

	const units = await db
		.insert(location)
		.values(
			[
				["901", typeA],
				["902", typeA],
				["903", typeA],
				["904", typeB],
			].map(([name, typologyId], position) => ({
				projectId,
				parentId: floor!.id,
				type: "unit" as const,
				name: name!,
				position,
				typologyId: typologyId!,
			})),
		)
		.returning({ id: location.id });
	const [plain, renamer, owner, typeBUnit] = units.map(({ id }) => id) as [
		string,
		string,
		string,
		string,
	];

	for (const unit of [plain, renamer, owner]) {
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
	await db
		.update(room)
		.set({ name: "Estar", renamed: true })
		.where(and(eq(room.locationId, renamer), eq(room.typologyRoomId, sala)));
	await db.insert(room).values({
		locationId: owner,
		name: "Lavanderia",
		position: 3,
	});
	await db.insert(room).values({
		locationId: typeBUnit,
		name: "Suíte",
		position: 0,
		typologyRoomId: suite,
	});

	return {
		projectId,
		typeA,
		typeB,
		spare,
		rooms: { sala, cozinha, sacada, suite },
		plain,
		renamer,
		owner,
		typeBUnit,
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

export async function typeOf(w: World, typologyId: string): Promise<Typology> {
	const res = await admin.agent.get(path(w, "typologies"));
	return typologyListSchema
		.parse(res.body)
		.typologies.find(({ id }) => id === typologyId)!;
}

export async function patchTypology(
	w: World,
	typologyId: string,
	body: object,
	as = manager,
) {
	const { version } = await typeOf(w, typologyId);
	return as.agent
		.patch(path(w, `typologies/${typologyId}`))
		.send({ version, ...body });
}

export const roomsOf = (type: Typology) =>
	type.rooms.map(({ id, name }) => ({ id, name }));

export function problemOf(res: request.Response) {
	return problemDetailsSchema.parse(res.body);
}

export function useTypologiesWorld() {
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
