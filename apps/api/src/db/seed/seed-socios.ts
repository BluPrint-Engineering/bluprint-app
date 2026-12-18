import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { config } from "dotenv";
import { readStorageConfig } from "../../files/storage/storage-config";
import { envSchema } from "../../lib/env";
import { sociosOrganizations } from "./socios/socios-directory";
import { sociosAccounts } from "./socios/socios-people";
import { reportSocios } from "./socios/socios-report";
import { runSocios } from "./socios/socios-run";
import { resolveSociosTarget } from "./socios/socios-target";

// relative to apps/api, the cwd every api script runs from
config({ path: ["../../.env.local", "../../.env"] });

const env = envSchema.parse(process.env);

async function openSeedApp() {
	// dynamic import: ConfigModule.forRoot snapshots process.env when app.module loads
	process.env.PASSWORD_BREACH_CHECK = "false";
	const { AppModule } = await import("../../app.module.js");
	return NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
}

async function main(): Promise<void> {
	const target = resolveSociosTarget(env.DATABASE_URL, process.env);
	readStorageConfig(env);
	const accounts = sociosAccounts(target.passwords);
	const app = await openSeedApp();
	try {
		const run = await runSocios(app, target, accounts);
		reportSocios(target, run, accounts, sociosOrganizations);
	} finally {
		await app.close();
	}
}

void main();
