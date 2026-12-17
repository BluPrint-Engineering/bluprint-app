import { pinSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { storedRow, useFilesWorld } from "../../../test/files-support";
import { FIXTURES, fixtureBytes } from "../../../test/fixtures/files-fixtures";
import {
	objectExists,
	photosChangedLines,
	rotatePhoto,
	turnablePin,
} from "../../../test/pin-photos-support";
import { createdPin } from "../../../test/pins-support";
import { storedFile } from "../../db/schema";

const world = useFilesWorld();

async function bytesOf(fileId: string): Promise<Buffer> {
	const row = (await storedRow(world, fileId))!;
	return Buffer.from((await world.storage.get(row.storageKey))!);
}

describe("#455: rotating a saved photo", () => {
	test("four quarter turns give back the original bytes of the photo and of its thumbnail", async () => {
		const { site, created } = await turnablePin(world);
		const [photo] = created.photos;
		let pin = created;

		for (let turn = 0; turn < 4; turn++) {
			const res = await rotatePhoto(
				world.manager,
				site.projectId,
				created.id,
				photo!.id,
				1,
			);
			expect(res.status).toBe(200);
			pin = pinSchema.parse(res.body);
		}

		const turned = pin.photos[0]!;
		expect(turned.id).toBe(photo!.id);
		expect(await bytesOf(turned.fileId)).toEqual(
			fixtureBytes(FIXTURES.turnableJpeg.name),
		);
		expect(await bytesOf(turned.thumbnailId)).toEqual(
			fixtureBytes(FIXTURES.turnableJpeg.name),
		);
		expect(await photosChangedLines(world, site.projectId, created.id)).toBe(4);
	});

	test("a quarter turn swaps the stored sides, keeps the position and removes the old files", async () => {
		const { site, created } = await turnablePin(world);
		const [photo] = created.photos;
		const keys = await Promise.all(
			[photo!.fileId, photo!.thumbnailId].map(
				async (id) => (await storedRow(world, id))!.storageKey,
			),
		);

		const res = await rotatePhoto(
			world.manager,
			site.projectId,
			created.id,
			photo!.id,
			1,
		);

		expect(res.status).toBe(200);
		const turned = pinSchema.parse(res.body).photos[0]!;
		expect(turned).toMatchObject({ id: photo!.id, position: 0 });
		expect(turned.fileId).not.toBe(photo!.fileId);
		expect(await storedRow(world, turned.fileId)).toMatchObject({
			width: FIXTURES.turnableJpeg.height,
			height: FIXTURES.turnableJpeg.width,
			state: "ready",
			usedByPin: true,
		});
		expect(await bytesOf(turned.fileId)).toEqual(
			fixtureBytes("turnable-90.jpg"),
		);
		for (const id of [photo!.fileId, photo!.thumbnailId]) {
			expect(await storedRow(world, id)).toBeUndefined();
		}
		expect(
			await Promise.all(keys.map((key) => objectExists(world, key))),
		).toEqual([false, false]);
	});

	test("a thumbnail that cannot be turned removes the photo's turned file again", async () => {
		const { site, created } = await turnablePin(
			world,
			world.manager,
			FIXTURES.cameraJpegTurned.name,
		);
		const put = jest.spyOn(world.storage, "put");

		const res = await rotatePhoto(
			world.manager,
			site.projectId,
			created.id,
			created.photos[0]!.id,
			1,
		);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "PIN_PHOTO_NOT_ROTATABLE" });
		const written = put.mock.calls.map(([key]) => key);
		put.mockRestore();
		expect(written).toHaveLength(1);
		expect(await objectExists(world, written[0]!)).toBe(false);
	});

	test("three quarter turns equal the golden counter-clockwise file", async () => {
		const { site, created } = await turnablePin(world);

		const res = await rotatePhoto(
			world.manager,
			site.projectId,
			created.id,
			created.photos[0]!.id,
			3,
		);

		expect(await bytesOf(pinSchema.parse(res.body).photos[0]!.fileId)).toEqual(
			fixtureBytes("turnable-270.jpg"),
		);
	});

	test("a photo that cannot be turned without re-encoding answers 409 and leaves the files and the stored rows as they were", async () => {
		const { site, created } = await createdPin(world);
		const rows = () =>
			world.db.$count(storedFile, eq(storedFile.projectId, site.projectId));
		const before = await rows();

		const res = await rotatePhoto(
			world.manager,
			site.projectId,
			created.id,
			created.photos[0]!.id,
			1,
		);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "PIN_PHOTO_NOT_ROTATABLE" });
		expect(await rows()).toBe(before);
		expect(await photosChangedLines(world, site.projectId, created.id)).toBe(0);
	});

	test.each([0, 4, 1.5, "1"])(
		"quarterTurns %p is refused with 400",
		async (turns) => {
			const { site, created } = await turnablePin(world);

			const res = await world.manager.agent
				.post(
					`/api/projects/${site.projectId}/pins/${created.id}/photos/${created.photos[0]!.id}/rotate`,
				)
				.send({ quarterTurns: turns });

			expect(res.status).toBe(400);
		},
	);
});
