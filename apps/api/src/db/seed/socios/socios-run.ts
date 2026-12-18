import { TransactionHost } from "@nestjs-cls/transactional";
import type { INestApplicationContext } from "@nestjs/common";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { eq, sql } from "drizzle-orm";
import { ClsService } from "nestjs-cls";
import type { createAuth } from "../../../auth/auth";
import { ObjectStorage } from "../../../files/storage/object-storage";
import { LicensesRepository } from "../../../licenses/licenses.repository";
import { imageOf, photoKey } from "../../../profile/photo/profile-photo-keys";
import { uuidV7 } from "../../../profile/photo/uuid-v7";
import { ProjectsRepository } from "../../../projects/projects.repository";
import {
	DATABASE,
	type Database,
	type DatabaseAdapter,
} from "../../database.module";
import { session, user } from "../../schema";
import { assertSafeToWipe } from "../seed-guards";
import { faceAsset } from "./socios-assets";
import { collectStoredKeys } from "./socios-old-files";
import type { SociosAccount } from "./socios-people";
import { SeedStorage } from "./socios-storage";
import type { SociosTarget } from "./socios-target";
import {
	type SociosWriters,
	writeSociosOrganizations,
} from "./socios-write-organizations";
import type { WrittenProject } from "./socios-write-project";

type Auth = ReturnType<typeof createAuth>;

export interface SociosRun {
	written: Map<string, WrittenProject[]>;
	removedFiles: number;
	keptFiles: number;
}

async function signUp(
	auth: Auth,
	accounts: SociosAccount[],
): Promise<Map<string, string>> {
	const userIdByEmail = new Map<string, string>();
	for (const { name, email, password } of accounts) {
		const created = await auth.api.signUpEmail({
			body: { name, email, password },
		});
		userIdByEmail.set(email, created.user.id);
	}
	return userIdByEmail;
}

async function giveFaces(
	db: Database,
	storage: SeedStorage,
	accounts: SociosAccount[],
	userIdByEmail: Map<string, string>,
): Promise<void> {
	const photos = accounts.flatMap((account) =>
		account.face
			? [
					{
						userId: userIdByEmail.get(account.email)!,
						photoId: uuidV7(),
						asset: faceAsset(account.face),
					},
				]
			: [],
	);
	await storage.putAll(
		photos.map(({ photoId, asset }) => ({
			key: photoKey(photoId),
			contentType: asset.contentType,
			bytes: asset.bytes,
		})),
	);
	for (const { userId, photoId } of photos) {
		await db
			.update(user)
			.set({ image: imageOf(photoId) })
			.where(eq(user.id, userId));
	}
}

export function runSocios(
	app: INestApplicationContext,
	target: SociosTarget,
	accounts: SociosAccount[],
	now = new Date(),
): Promise<SociosRun> {
	const db = app.get<Database>(DATABASE);
	const txHost = app.get<TransactionHost<DatabaseAdapter>>(TransactionHost);
	const storage = new SeedStorage(app.get(ObjectStorage));
	const writers = (userIdByEmail: Map<string, string>): SociosWriters => ({
		txHost,
		licensesRepository: app.get(LicensesRepository),
		projectsRepository: app.get(ProjectsRepository),
		storage,
		userIdByEmail,
		now,
	});

	return app.get(ClsService).run(async () => {
		if (target.kind === "remote") await assertSafeToWipe(db, target.host);
		const oldKeys = await collectStoredKeys(db);
		let wiped = false;
		try {
			// organization cascades to member/license/project/project_member; user cascades to session/account
			await db.execute(
				sql`TRUNCATE TABLE "user", "verification", "organization" CASCADE`,
			);
			wiped = true;
			const auth = app.get<AuthService<Auth>>(AuthService).instance;
			const userIdByEmail = await signUp(auth, accounts);
			await giveFaces(db, storage, accounts, userIdByEmail);
			const written = await txHost.withTransaction(() =>
				writeSociosOrganizations(writers(userIdByEmail)),
			);
			await db.delete(session);
			const stale = await removeStale(storage, oldKeys);
			return { written, ...stale };
		} catch (error) {
			await storage.removeAll(storage.written);
			if (wiped) await removeStale(storage, oldKeys);
			throw error;
		}
	});
}

async function removeStale(
	storage: SeedStorage,
	oldKeys: string[],
): Promise<{ removedFiles: number; keptFiles: number }> {
	const failed = await storage.removeAll(oldKeys);
	return {
		removedFiles: new Set(oldKeys).size - failed.length,
		keptFiles: failed.length,
	};
}
