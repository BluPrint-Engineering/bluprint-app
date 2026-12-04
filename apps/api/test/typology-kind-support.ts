import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { type LocationDetail } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { bootApp } from "./boot-app";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { member, project } from "../src/db/schema";

export const SIGN_UP = "/api/auth/sign-up/email";
export const PASSWORD = "senha-de-obra-123";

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
	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();

		app = await bootApp(moduleRef);

		server = app.getHttpServer() as Server;
		db = app.get<Database>(DATABASE);

		admin = request.agent(server);
		const res = await admin.post(SIGN_UP).send({
			email: `${randomUUID()}@example.com`,
			password: PASSWORD,
			name: "Admin da Construtora",
		});
		const userId = (res.body as { user: { id: string } }).user.id;
		const found = await db.query.member.findFirst({
			where: eq(member.userId, userId),
		});
		organizationId = found!.organizationId;
	});

	afterAll(async () => {
		await app.close();
	});
}
