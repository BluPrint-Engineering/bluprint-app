import { Server } from "node:http";
import { type LocationDetail } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { project } from "../src/db/schema";
import { organizationOf, SignUps } from "./auth-support";

export let app: INestApplication;
export let server: Server;
export let db: Database;
export let admin: ReturnType<typeof request.agent>;
export let organizationId: string;

export async function newProject(): Promise<string> {
	const [created] = await db
		.insert(project)
		.values({ organizationId, name: "Casa Moinhos", reservedUnits: 50 })
		.returning({ id: project.id });
	return created!.id;
}

export const roomNames = (detail: LocationDetail) =>
	detail.rooms.map(({ name }) => name);

export function useTypologyKindWorld() {
	let signUps: SignUps | undefined;

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);

		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);
		signUps = new SignUps(server, db);

		const person = await signUps.add("Admin da Construtora");
		admin = person.agent;
		organizationId = await organizationOf(db, person.userId);
	});

	afterAll(async () => {
		try {
			await signUps?.removeAll();
		} finally {
			await app.close();
		}
	});
}
