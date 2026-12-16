import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { TestingModule } from "@nestjs/testing";
import { configureApp, nestApplicationOptions } from "../src/app";

export const SUPERTEST_CONNECTS_TO = "127.0.0.1";

const appsByServer = new WeakMap<Server, INestApplication>();

export async function bootApp(
	moduleRef: TestingModule,
): Promise<INestApplication> {
	const app = moduleRef.createNestApplication(nestApplicationOptions);
	configureApp(app);
	await app.listen(0, SUPERTEST_CONNECTS_TO);
	appsByServer.set(app.getHttpServer() as Server, app);
	return app;
}

export function appOf(server: Server): INestApplication {
	const app = appsByServer.get(server);
	if (!app) {
		throw new Error("The server was not started by bootApp");
	}
	return app;
}
