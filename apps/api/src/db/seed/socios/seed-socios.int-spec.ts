import { randomUUID } from "node:crypto";
import "reflect-metadata";
import type { INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { count, eq } from "drizzle-orm";
import { Client } from "pg";
import { uploadKey } from "../../../files/file-keys";
import { ObjectStorage } from "../../../files/storage/object-storage";
import { photoIdOf, photoKey } from "../../../profile/photo/profile-photo-keys";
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
		if (db) {
			for (const key of [...(await fileKeys()), ...(await profileKeys())]) {
				await storage.remove(key);
			}
		}
		await app?.close();
		await admin((client) =>
			client.query(`DROP DATABASE IF EXISTS "${scratchDatabase}" WITH (FORCE)`),
		);
	});

	const fileKeys = async () =>
		(await db.select({ key: storedFile.storageKey }).from(storedFile)).map(
			(row) => row.key,
		);
	const profileKeys = async () =>
		(await db.select({ image: user.image }).from(user)).flatMap((row) => {
			const photoId = photoIdOf(row.image);
			return photoId === null ? [] : [photoKey(photoId)];
		});

	test(
		"a run writes three construtoras with four obras each, and the next run replaces the first one's files and profile photos",
		async () => {
			const first = await runSocios(app, target, accounts);
			const [pending] = await db
				.select({ id: storedFile.id, projectId: storedFile.projectId })
				.from(storedFile);
			const pendingKey = uploadKey(pending!);
			await fetch(await storage.createUploadUrl(pendingKey, "image/png"), {
				method: "PUT",
				headers: { "Content-Type": "image/png" },
				body: new Uint8Array([1]),
			});
			const firstKeys = [
				...(await fileKeys()),
				...(await profileKeys()),
				pendingKey,
			];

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
			expect(await profileKeys()).toHaveLength(
				accounts.filter((account) => account.face).length,
			);
			for (const key of firstKeys) {
				expect(await storage.getSize(key)).not.toBeNull();
			}

			for (const { name, admin: adminAccount } of sociosOrganizations) {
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
			}

			const second = await runSocios(app, target, accounts);
			const secondKeys = [...(await fileKeys()), ...(await profileKeys())];

			expect(second.keptFiles).toBe(0);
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

	test(
		"a run that fails after the wipe keeps the previous files and leaves no new ones behind",
		async () => {
			await runSocios(app, target, accounts);
			const keptKeys = [...(await fileKeys()), ...(await profileKeys())];
			const stored = new Set(keptKeys);
			const written = jest.spyOn(storage, "createUploadUrl");

			await expect(
				runSocios(app, target, [...accounts, accounts[0]!]),
			).rejects.toThrow();

			for (const key of keptKeys) {
				expect(await storage.getSize(key)).not.toBeNull();
			}
			const faceKeys = await Promise.all(
				written.mock.calls
					.map(([key]) => key)
					.filter((key) => !stored.has(key))
					.map((key) => storage.getSize(key)),
			);
			expect(faceKeys.filter((size) => size !== null)).toEqual([]);
			written.mockRestore();
		},
		SEED_TIMEOUT_MS,
	);
});
