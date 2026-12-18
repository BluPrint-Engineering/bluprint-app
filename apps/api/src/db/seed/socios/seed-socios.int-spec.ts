import { randomUUID } from "node:crypto";
import "reflect-metadata";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { count, eq } from "drizzle-orm";
import { Client } from "pg";
import { ObjectStorage } from "../../../files/storage/object-storage";
import { DATABASE, type Database } from "../../database.module";
import { applyMigrations } from "../../migrator";
import { member, organization, project, storedFile, user } from "../../schema";
import { sociosOrganizations } from "./socios-directory";
import { sociosAccounts } from "./socios-people";
import { runSocios } from "./socios-run";
import { resolveSociosTarget } from "./socios-target";

const SEED_TIMEOUT_MS = 300_000;
const scratchDatabase = `bluprint_socios_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
const urlFor = (database: string) => {
	const url = new URL(process.env.DATABASE_URL!);
	url.pathname = `/${database}`;
	return url.toString();
};
const admin = async <T>(run: (client: Client) => Promise<T>): Promise<T> => {
	const client = new Client({ connectionString: urlFor("postgres") });
	await client.connect();
	try {
		return await run(client);
	} finally {
		await client.end();
	}
};

describe("the sócios fixture on a scratch database", () => {
	let app: INestApplicationContext;
	let db: Database;
	let storage: ObjectStorage;
	const target = resolveSociosTarget(urlFor(scratchDatabase), {});
	const accounts = sociosAccounts(target.passwords);

	beforeAll(async () => {
		await admin((client) =>
			client.query(`CREATE DATABASE "${scratchDatabase}"`),
		);
		await applyMigrations(urlFor(scratchDatabase));
		process.env.DATABASE_URL = urlFor(scratchDatabase);
		const { AppModule } = await import("../../../app.module.js");
		app = await NestFactory.createApplicationContext(AppModule, {
			logger: ["error"],
		});
		db = app.get<Database>(DATABASE);
		storage = app.get(ObjectStorage);
	}, SEED_TIMEOUT_MS);

	afterAll(async () => {
		await app?.close();
		await admin((client) =>
			client.query(`DROP DATABASE IF EXISTS "${scratchDatabase}" WITH (FORCE)`),
		);
	});

	const fileKeys = async () =>
		(await db.select({ key: storedFile.storageKey }).from(storedFile)).map(
			(row) => row.key,
		);

	test(
		"a run writes three construtoras with four obras each, and the next run replaces the first one's files",
		async () => {
			const first = await runSocios(app, target, accounts);
			const firstKeys = await fileKeys();

			expect(await db.select({ n: count() }).from(organization)).toEqual([
				{ n: 3 },
			]);
			expect(await db.select({ n: count() }).from(project)).toEqual([
				{ n: 12 },
			]);
			expect(await db.select({ n: count() }).from(user)).toEqual([
				{ n: accounts.length },
			]);
			expect(first.removedFiles).toBe(0);
			expect(firstKeys.length).toBeGreaterThan(0);
			for (const key of firstKeys) {
				expect(await storage.getSize(key)).not.toBeNull();
			}

			const second = await runSocios(app, target, accounts);
			const secondKeys = await fileKeys();

			expect(second.keptFiles).toBe(0);
			expect(second.removedFiles).toBeGreaterThanOrEqual(firstKeys.length);
			expect(new Set(secondKeys).size).toBe(secondKeys.length);
			for (const key of firstKeys) {
				expect(await storage.getSize(key)).toBeNull();
			}
			for (const key of secondKeys) {
				expect(await storage.getSize(key)).not.toBeNull();
			}
			expect(await db.select({ n: count() }).from(organization)).toEqual([
				{ n: 3 },
			]);
		},
		SEED_TIMEOUT_MS,
	);

	test.each(sociosOrganizations)(
		"$name has its admin and the employees' team",
		async ({ name, admin: adminAccount }) => {
			const [org] = await db
				.select({ id: organization.id })
				.from(organization)
				.where(eq(organization.name, name));
			const members = await db
				.select({ email: user.email })
				.from(member)
				.innerJoin(user, eq(user.id, member.userId))
				.where(eq(member.organizationId, org!.id));

			expect(members.map((row) => row.email)).toContain(adminAccount.email);
			expect(members).toHaveLength(7);
		},
	);
});
