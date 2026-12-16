import { FileUpload } from "@bluprint/shared";
import {
	TransactionAlreadyActiveError,
	TransactionHost,
} from "@nestjs-cls/transactional";
import { eq, sql } from "drizzle-orm";
import { FIXTURES, fixtureBytes } from "../../test/fixtures/files-fixtures";
import {
	askLink,
	bytesBehind,
	confirm,
	createProject,
	FilesWorld,
	linkFor,
	objectSizes,
	put,
	storedRow,
	uploadConfirmed,
	uploadRequest,
	useFilesWorld,
} from "../../test/files-support";
import { ProblemException } from "../common/problems/problem.exception";
import { DatabaseAdapter } from "../db/database.module";
import { storedFile } from "../db/schema";
import { StoredFilesService } from "./stored-files.service";

const world = useFilesWorld();

const PNG = FIXTURES.planPng.name;

async function uploadedPending(w: FilesWorld, projectId: string) {
	const body = await uploadRequest(w, PNG, "plan", "image/png");
	await put(
		await linkFor(w.manager, projectId, body),
		fixtureBytes(PNG),
		"image/png",
	);
	return (await storedRow(w, body.id))!;
}

async function linkIssuedAgo(fileId: string, interval: string) {
	await world.db
		.update(storedFile)
		.set({ linkIssuedAt: sql`now() - ${interval}::interval` })
		.where(eq(storedFile.id, fileId));
	return (await storedRow(world, fileId))!.linkIssuedAt;
}

describe("sending the same request again", () => {
	test("asking twice with the same id answers a new link and keeps one pending file", async () => {
		const projectId = await createProject(world);
		const body = await uploadRequest(world, PNG, "plan", "image/png");

		await askLink(world.manager, projectId, body);
		const firstIssued = await linkIssuedAgo(body.id, "10 minutes");
		const second = await askLink(world.manager, projectId, body);

		expect(second.status).toBe(201);
		expect(
			(await storedRow(world, body.id))!.linkIssuedAt.getTime(),
		).toBeGreaterThan(firstIssued.getTime());
		expect(
			await world.db.query.storedFile.findMany({
				where: eq(storedFile.id, body.id),
			}),
		).toHaveLength(1);
		await put(
			(second.body as FileUpload).uploadUrl!,
			fixtureBytes(PNG),
			"image/png",
		);
		expect((await confirm(world.manager, projectId, body.id)).status).toBe(200);
	});

	test("confirming twice answers the same file", async () => {
		const projectId = await createProject(world);
		const { id } = await uploadedPending(world, projectId);

		const first = await confirm(world.manager, projectId, id);
		const second = await confirm(world.assistant, projectId, id);

		expect(second.status).toBe(200);
		expect(second.body).toEqual(first.body);
	});

	test("uploading other bytes through the first link after the confirm leaves the confirmed file as it is", async () => {
		const projectId = await createProject(world);
		const body = await uploadRequest(world, PNG, "plan", "image/png");
		const link = await linkFor(world.manager, projectId, body);
		await put(link, fixtureBytes(PNG), "image/png");
		const confirmed = await confirm(world.manager, projectId, body.id);

		await put(link, fixtureBytes(FIXTURES.planPdf.name), "image/png");

		const opened = await world.manager.agent.get(`/api/files/${body.id}`);
		expect(await bytesBehind(opened.headers.location!)).toEqual(
			fixtureBytes(PNG),
		);
		expect((await confirm(world.manager, projectId, body.id)).body).toEqual(
			confirmed.body,
		);
	});

	test("asking again for a confirmed file answers no link and leaves the file as it is", async () => {
		const projectId = await createProject(world);
		const confirmed = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			PNG,
			"plan",
			"image/png",
		);

		const res = await askLink(world.manager, projectId, {
			id: confirmed.id,
			purpose: "plan",
			contentType: "image/png",
			size: confirmed.size,
		});

		expect(res.status).toBe(201);
		expect(res.body).toEqual({ id: confirmed.id, uploadUrl: null });
		expect(
			(await confirm(world.manager, projectId, confirmed.id)).body,
		).toEqual(confirmed);
	});
});

describe("pending files left behind", () => {
	test("a link request deletes the project's pending files whose last link is more than 1 hour old, with their uploads", async () => {
		const projectId = await createProject(world);
		const otherProjectId = await createProject(world);
		const stale = await uploadedPending(world, projectId);
		const recent = await uploadedPending(world, projectId);
		const elsewhere = await uploadedPending(world, otherProjectId);
		await linkIssuedAgo(stale.id, "2 hours");
		await linkIssuedAgo(elsewhere.id, "2 hours");

		await linkFor(
			world.assistant,
			projectId,
			await uploadRequest(world, PNG, "plan", "image/png"),
		);

		expect(await storedRow(world, stale.id)).toBeUndefined();
		expect(await objectSizes(world, stale)).toEqual({
			upload: null,
			confirmed: null,
		});
		for (const kept of [recent, elsewhere]) {
			expect(await storedRow(world, kept.id)).toBeDefined();
			expect(await objectSizes(world, kept)).toEqual({
				upload: fixtureBytes(PNG).length,
				confirmed: null,
			});
		}
	});

	test("asking again for a pending file keeps it from counting as left behind", async () => {
		const projectId = await createProject(world);
		const pending = await uploadedPending(world, projectId);
		await linkIssuedAgo(pending.id, "2 hours");

		await linkFor(world.manager, projectId, {
			id: pending.id,
			purpose: "plan",
			contentType: "image/png",
			size: pending.size,
		});

		expect((await storedRow(world, pending.id))?.state).toBe("pending");
		expect((await confirm(world.manager, projectId, pending.id)).status).toBe(
			200,
		);
	});
});

describe("what plans and pins use from the files module", () => {
	const files = () => world.app.get(StoredFilesService);

	test("requiring ready files answers each one's dimensions", async () => {
		const projectId = await createProject(world);
		const plan = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			PNG,
			"plan",
			"image/png",
		);

		expect(await files().requireReady(projectId, [plan.id], "plan")).toEqual([
			plan,
		]);
	});

	test("requiring a pending file, another project's or another purpose's refuses with 409 FILE_NOT_READY", async () => {
		const projectId = await createProject(world);
		const otherProjectId = await createProject(world);
		const pending = await uploadedPending(world, projectId);
		const elsewhere = await uploadConfirmed(
			world,
			world.manager,
			otherProjectId,
			PNG,
			"plan",
			"image/png",
		);
		const photo = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.pinPhotoJpeg.name,
			"pin_photo",
			"image/jpeg",
		);

		for (const fileId of [pending.id, elsewhere.id, photo.id]) {
			const refused = files().requireReady(projectId, [fileId], "plan");

			await expect(refused).rejects.toBeInstanceOf(ProblemException);
			await expect(refused).rejects.toMatchObject({
				problem: { status: 409, code: "FILE_NOT_READY" },
			});
		}
	});

	test("removing files deletes their records and their uploads, and leaves another project's", async () => {
		const projectId = await createProject(world);
		const otherProjectId = await createProject(world);
		const photo = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.pinPhotoJpeg.name,
			"pin_photo",
			"image/jpeg",
		);
		const elsewhere = await uploadConfirmed(
			world,
			world.manager,
			otherProjectId,
			PNG,
			"plan",
			"image/png",
		);
		const photoKey = (await storedRow(world, photo.id))!.storageKey;
		const elsewhereKey = (await storedRow(world, elsewhere.id))!.storageKey;

		await files().remove(projectId, [photo.id, elsewhere.id]);

		expect(await storedRow(world, photo.id)).toBeUndefined();
		expect(await world.storage.getSize(photoKey)).toBeNull();
		expect(await storedRow(world, elsewhere.id)).toBeDefined();
		expect(await world.storage.getSize(elsewhereKey)).toBe(
			fixtureBytes(PNG).length,
		);
	});

	test("removing files inside a transaction is refused and leaves them, so a rollback never brings back a record whose upload is gone", async () => {
		const projectId = await createProject(world);
		const photo = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.pinPhotoJpeg.name,
			"pin_photo",
			"image/jpeg",
		);
		const photoKey = (await storedRow(world, photo.id))!.storageKey;
		const txHost =
			world.app.get<TransactionHost<DatabaseAdapter>>(TransactionHost);

		const refused = txHost.withTransaction(() =>
			files().remove(projectId, [photo.id]),
		);

		await expect(refused).rejects.toBeInstanceOf(TransactionAlreadyActiveError);
		expect(await storedRow(world, photo.id)).toBeDefined();
		expect(await world.storage.getSize(photoKey)).toBe(
			fixtureBytes(FIXTURES.pinPhotoJpeg.name).length,
		);
	});
});
