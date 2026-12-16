import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import type {
	CreateFileUpload,
	FileContentType,
	FilePurpose,
	FileUpload,
	StoredFile,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq, sql } from "drizzle-orm";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { uploadKey } from "../src/files/file-keys";
import { ObjectStorage } from "../src/files/storage/object-storage";
import { project, projectMember, storedFile } from "../src/db/schema";
import {
	joinOrganization,
	organizationOf,
	Person,
	SignUps,
} from "./auth-support";
import { bootApp } from "./boot-app";
import { fixtureBytes } from "./fixtures/files-fixtures";

export interface FilesWorld {
	app: INestApplication;
	server: Server;
	db: Database;
	storage: ObjectStorage;
	admin: Person;
	manager: Person;
	assistant: Person;
	unlinked: Person;
	otherAdmin: Person;
}

export const filesPath = (projectId: string, rest = "") =>
	`/api/projects/${projectId}/files${rest}`;

export function useFilesWorld(): FilesWorld {
	const world = {} as FilesWorld;
	let signUps: SignUps | undefined;

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();
		world.app = await bootApp(moduleRef);
		world.server = world.app.getHttpServer() as Server;
		world.db = world.app.get<Database>(DATABASE);
		world.storage = world.app.get(ObjectStorage);
		signUps = new SignUps(world.server, world.db);

		world.admin = await signUps.add("Admin da Construtora");
		world.manager = await signUps.add("Gerente Vinculada");
		world.assistant = await signUps.add("Assistente Vinculado");
		world.unlinked = await signUps.add("Gerente Sem Vínculo");
		world.otherAdmin = await signUps.add("Admin de Outra Construtora");

		const organizationId = await organizationOf(world.db, world.admin.userId);
		await joinOrganization(world.db, world.manager, organizationId, "manager");
		await joinOrganization(
			world.db,
			world.assistant,
			organizationId,
			"assistant",
		);
		await joinOrganization(world.db, world.unlinked, organizationId, "manager");
	});

	afterAll(async () => {
		try {
			await signUps?.removeAll();
		} finally {
			await world.app.close();
		}
	});

	return world;
}

export async function createProject(
	world: FilesWorld,
	person: Person = world.admin,
): Promise<string> {
	const id = randomUUID();
	const res = await person.agent
		.post("/api/projects")
		.send({ id, name: "Casa Moinhos", units: 1 });
	expect(res.status).toBe(201);
	await world.db.insert(projectMember).values([
		{ projectId: id, userId: world.manager.userId, role: "manager" },
		{ projectId: id, userId: world.assistant.userId, role: "assistant" },
	]);
	return id;
}

export async function deliver(world: FilesWorld, projectId: string) {
	await world.db
		.update(project)
		.set({ status: "delivered", deliveredAt: new Date() })
		.where(eq(project.id, projectId));
}

export async function newFileId(world: FilesWorld): Promise<string> {
	const result = await world.db.execute<{ id: string }>(
		sql`select uuidv7() as id`,
	);
	return result.rows[0]!.id;
}

export async function uploadRequest(
	world: FilesWorld,
	fixture: string,
	purpose: FilePurpose,
	contentType: FileContentType,
): Promise<CreateFileUpload> {
	return {
		id: await newFileId(world),
		purpose,
		contentType,
		size: fixtureBytes(fixture).length,
	};
}

export const askLink = (
	person: Person,
	projectId: string,
	body: CreateFileUpload,
) => person.agent.post(filesPath(projectId)).send(body);

export const confirm = (person: Person, projectId: string, fileId: string) =>
	person.agent.post(filesPath(projectId, `/${fileId}/confirm`));

export async function linkFor(
	person: Person,
	projectId: string,
	body: CreateFileUpload,
): Promise<string> {
	const res = await askLink(person, projectId, body);
	expect(res.status).toBe(201);
	return (res.body as FileUpload).uploadUrl!;
}

export async function put(
	uploadUrl: string,
	bytes: Uint8Array,
	contentType: string,
): Promise<void> {
	const res = await fetch(uploadUrl, {
		method: "PUT",
		headers: { "Content-Type": contentType },
		body: bytes,
	});
	expect(res.status).toBe(200);
}

export async function uploadConfirmed(
	world: FilesWorld,
	person: Person,
	projectId: string,
	fixture: string,
	purpose: FilePurpose,
	contentType: FileContentType,
): Promise<StoredFile> {
	const body = await uploadRequest(world, fixture, purpose, contentType);
	await put(
		await linkFor(person, projectId, body),
		fixtureBytes(fixture),
		contentType,
	);
	const res = await confirm(person, projectId, body.id);
	expect(res.status).toBe(200);
	return res.body as StoredFile;
}

export async function storedRow(world: FilesWorld, fileId: string) {
	return world.db.query.storedFile.findFirst({
		where: eq(storedFile.id, fileId),
	});
}

export async function objectSizes(
	world: FilesWorld,
	row: { projectId: string; id: string; storageKey: string },
) {
	return {
		upload: await world.storage.getSize(uploadKey(row)),
		confirmed: await world.storage.getSize(row.storageKey),
	};
}

export async function bytesBehind(location: string): Promise<Buffer> {
	const res = await fetch(location);
	expect(res.status).toBe(200);
	return Buffer.from(await res.arrayBuffer());
}
