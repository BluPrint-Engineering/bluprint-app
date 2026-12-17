import type { CreatePin } from "@bluprint/shared";
import { eq, sql } from "drizzle-orm";
import { FIXTURES, fixtureBytes } from "../../test/fixtures/files-fixtures";
import {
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
import { holderPid, untilBlockedBy } from "../../test/lock-support";
import { createdPin, pinPhotoInput } from "../../test/pins-support";
import { pinPhoto, project, storedFile } from "../db/schema";
import { FilesRepository } from "./files.repository";

const world = useFilesWorld();

const PHOTO = FIXTURES.cameraJpegTurned.name;
const THUMBNAIL = FIXTURES.pinPhotoJpeg.name;

type PhotoPair = CreatePin["photos"][number];

async function uploadedAgo(fileId: string, interval: string) {
	await world.db
		.update(storedFile)
		.set({ uploadedAt: sql`now() - ${interval}::interval` })
		.where(eq(storedFile.id, fileId));
}

async function pairUploadedAgo(pair: PhotoPair, interval: string) {
	await uploadedAgo(pair.fileId, interval);
	await uploadedAgo(pair.thumbnailId, interval);
}

async function rowsOf(pair: PhotoPair) {
	return {
		photoRow: (await storedRow(world, pair.fileId))!,
		thumbnailRow: (await storedRow(world, pair.thumbnailId))!,
	};
}

async function askAnyLink(w: FilesWorld, projectId: string) {
	await linkFor(
		w.assistant,
		projectId,
		await uploadRequest(w, PHOTO, "pin_photo", "image/jpeg"),
	);
}

async function expectKept(pair: PhotoPair) {
	for (const [id, fixture] of [
		[pair.fileId, PHOTO],
		[pair.thumbnailId, THUMBNAIL],
	] as const) {
		const row = await storedRow(world, id);
		expect(row?.state).toBe("ready");
		expect((await objectSizes(world, row!)).confirmed).toBe(
			fixtureBytes(fixture).length,
		);
	}
}

describe("pin photos and thumbnails no pin uses", () => {
	test("a link request deletes the project's ready pin photos and thumbnails no pin uses, uploaded more than 1 hour ago, with their confirmed and upload objects", async () => {
		const projectId = await createProject(world);
		const otherProjectId = await createProject(world);
		const cancelled = await pinPhotoInput(world, projectId);
		const elsewhere = await pinPhotoInput(world, otherProjectId);
		const resent = await uploadRequest(world, PHOTO, "pin_photo", "image/jpeg");
		const resentLink = await linkFor(world.manager, projectId, resent);
		await put(resentLink, fixtureBytes(PHOTO), "image/jpeg");
		expect((await confirm(world.manager, projectId, resent.id)).status).toBe(
			200,
		);
		await put(resentLink, fixtureBytes(PHOTO), "image/jpeg");
		const resentRow = (await storedRow(world, resent.id))!;
		expect(await objectSizes(world, resentRow)).toEqual({
			upload: fixtureBytes(PHOTO).length,
			confirmed: fixtureBytes(PHOTO).length,
		});
		const { photoRow, thumbnailRow } = await rowsOf(cancelled);
		await pairUploadedAgo(cancelled, "2 hours");
		await pairUploadedAgo(elsewhere, "2 hours");
		await uploadedAgo(resent.id, "2 hours");

		await askAnyLink(world, projectId);

		for (const row of [photoRow, thumbnailRow, resentRow]) {
			expect(await storedRow(world, row.id)).toBeUndefined();
			expect(await objectSizes(world, row)).toEqual({
				upload: null,
				confirmed: null,
			});
			expect(
				(await world.manager.agent.get(`/api/files/${row.id}`)).status,
			).toBe(404);
		}
		await expectKept(elsewhere);
	});

	test("a pair uploaded less than 1 hour ago stays, so a form still open can save its pin with it", async () => {
		const { site, input } = await createdPin(world);
		const draft = await pinPhotoInput(world, site.projectId);
		await pairUploadedAgo(draft, "30 minutes");

		await askAnyLink(world, site.projectId);

		await expectKept(draft);
		const saved = await world.manager.agent
			.post(`/api/projects/${site.projectId}/pins`)
			.send({
				...input,
				id: draft.id,
				photos: [draft],
			} satisfies CreatePin);
		expect(saved.status).toBe(201);
	});

	test("a pair a pin uses stays, and the pin's photo still opens", async () => {
		const { site, created } = await createdPin(world);
		const saved = created.photos[0]!;
		await pairUploadedAgo(saved, "2 hours");

		await askAnyLink(world, site.projectId);

		await expectKept(saved);
		const opened = await world.manager.agent.get(`/api/files/${saved.fileId}`);
		expect(await bytesBehind(opened.headers.location!)).toEqual(
			fixtureBytes(PHOTO),
		);
	});

	test("saving a pin marks its photo and thumbnail as used by a pin, and a draft pair stays unmarked", async () => {
		const { site, created } = await createdPin(world);
		const draft = await pinPhotoInput(world, site.projectId);

		const saved = await rowsOf(created.photos[0]!);
		const unsaved = await rowsOf(draft);

		expect(saved.photoRow.usedByPin).toBe(true);
		expect(saved.thumbnailRow.usedByPin).toBe(true);
		expect(unsaved.photoRow.usedByPin).toBe(false);
		expect(unsaved.thumbnailRow.usedByPin).toBe(false);
	});

	test("a ready plan file stays, even one no plan uses", async () => {
		const projectId = await createProject(world);
		const plan = await uploadConfirmed(
			world,
			world.manager,
			projectId,
			FIXTURES.planPng.name,
			"plan",
			"image/png",
		);
		await uploadedAgo(plan.id, "2 hours");

		await askAnyLink(world, projectId);

		const row = await storedRow(world, plan.id);
		expect(row?.state).toBe("ready");
		expect((await objectSizes(world, row!)).confirmed).toBe(
			fixtureBytes(FIXTURES.planPng.name).length,
		);
	});

	test("a file the bucket fails to remove keeps its record, and the next link request removes it", async () => {
		const projectId = await createProject(world);
		const cancelled = await pinPhotoInput(world, projectId);
		const { photoRow, thumbnailRow } = await rowsOf(cancelled);
		await pairUploadedAgo(cancelled, "2 hours");
		const remove = world.storage.remove.bind(world.storage);
		const failing = jest
			.spyOn(world.storage, "remove")
			.mockImplementation((key) =>
				key === photoRow.storageKey
					? Promise.reject(new Error("The bucket is unavailable."))
					: remove(key),
			);

		try {
			await askAnyLink(world, projectId);
		} finally {
			failing.mockRestore();
		}

		expect(await storedRow(world, photoRow.id)).toBeDefined();
		expect(await storedRow(world, thumbnailRow.id)).toBeUndefined();

		await askAnyLink(world, projectId);

		expect(await storedRow(world, photoRow.id)).toBeUndefined();
		expect(await objectSizes(world, photoRow)).toEqual({
			upload: null,
			confirmed: null,
		});
	});

	test("a bucket that never answers is given up on, so the link request answers and the file waits for the next request", async () => {
		const projectId = await createProject(world);
		const cancelled = await pinPhotoInput(world, projectId);
		const { photoRow, thumbnailRow } = await rowsOf(cancelled);
		await pairUploadedAgo(cancelled, "2 hours");
		const remove = world.storage.remove.bind(world.storage);
		const hanging = jest
			.spyOn(world.storage, "remove")
			.mockImplementation((key, signal) =>
				key === photoRow.storageKey
					? new Promise((_, gaveUp) =>
							signal?.addEventListener("abort", () =>
								gaveUp(new Error("The bucket did not answer in time.")),
							),
						)
					: remove(key, signal),
			);

		try {
			await askAnyLink(world, projectId);
		} finally {
			hanging.mockRestore();
		}

		expect(await storedRow(world, photoRow.id)).toBeDefined();
		expect(await storedRow(world, thumbnailRow.id)).toBeUndefined();

		await askAnyLink(world, projectId);

		expect(await storedRow(world, photoRow.id)).toBeUndefined();
	});

	test("a pin saved with an hour-old pair while the link request is cleaning up keeps the pair", async () => {
		const { site, created } = await createdPin(world);
		const attaching = await pinPhotoInput(world, site.projectId);
		await pairUploadedAgo(attaching, "2 hours");
		const files = world.app.get(FilesRepository);
		const scan = files.unusedPinFiles.bind(files);
		let saving: Promise<void> = Promise.resolve();
		const scanned = jest
			.spyOn(files, "unusedPinFiles")
			.mockImplementationOnce(async (...args) => {
				const found = await scan(...args);
				await new Promise<void>((attached, failed) => {
					saving = world.db.transaction(async (tx) => {
						await tx
							.select({ id: project.id })
							.from(project)
							.where(eq(project.id, site.projectId))
							.for("no key update");
						await tx.insert(pinPhoto).values({
							...attaching,
							projectId: site.projectId,
							pinId: created.id,
							position: 1,
						});
						attached();
						await untilBlockedBy(world.db, await holderPid(tx), 1);
					});
					saving.catch(failed);
				});
				return found;
			});

		try {
			await askAnyLink(world, site.projectId);
			await saving;
		} finally {
			scanned.mockRestore();
		}

		await expectKept(attaching);
	});
});
