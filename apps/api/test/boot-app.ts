import { INestApplication } from "@nestjs/common";
import { TestingModule } from "@nestjs/testing";
import { configureApp, nestApplicationOptions } from "../src/app";

const SUPERTEST_CONNECTS_TO = "127.0.0.1";

export async function bootApp(
	moduleRef: TestingModule,
): Promise<INestApplication> {
	const app = moduleRef.createNestApplication(nestApplicationOptions);
	configureApp(app);
	await app.listen(0, SUPERTEST_CONNECTS_TO);
	return app;
}
