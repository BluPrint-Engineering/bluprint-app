import { type Pin, pinSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import {
	newFileId,
	storedRow,
	useFilesWorld,
} from "../../../test/files-support";
import {
	addPhoto,
	deletePhoto,
	filesOf,
	objectExists,
	photosChangedLines,
	replacePhoto,
	rotatePhoto,
	siblingPin,
	turnablePhoto,
	turnablePin,
} from "../../../test/pin-photos-support";
import { pinPath } from "../../../test/pins-support";
import { pinPhoto } from "../../db/schema";

const world = useFilesWorld();

async function oldKeys(photo: Pin["photos"][number]) {
	return Promise.all(
		[photo.fileId, photo.thumbnailId].map(
			async (id) => (await storedRow(world, id))!.storageKey,
		),
	);
}

const ids = (pin: Pin) => pin.photos.map(({ id }) => id);
const positions = (pin: Pin) => pin.photos.map(({ position }) => position);

describe("#455: photos of a saved pin", () => {
	test("adds photos up to three in total, counting the saved ones, and refuses the fourth", async () => {
		const { site, created } = await turnablePin(world);
		const second = await turnablePhoto(world, site.projectId);
		const third = await turnablePhoto(world, site.projectId);
		const fourth = await turnablePhoto(world, site.projectId);

		const addedSecond = await addPhoto(
			world.manager,
			site.projectId,
			created.id,
			second,
		);
		const addedThird = await addPhoto(
			world.manager,
			site.projectId,
			created.id,
			third,
		);
		const refused = await addPhoto(
			world.manager,
			site.projectId,
			created.id,
			fourth,
		);

		expect([addedSecond.status, addedThird.status]).toEqual([201, 201]);
		expect(ids(pinSchema.parse(addedThird.body))).toEqual([
			created.photos[0]!.id,
			second.id,
			third.id,
		]);
		expect(positions(pinSchema.parse(addedThird.body))).toEqual([0, 1, 2]);
		expect(refused.status).toBe(409);
		expect(refused.body).toMatchObject({ code: "PIN_PHOTO_LIMIT" });
		expect(
			await world.db.$count(pinPhoto, eq(pinPhoto.pinId, created.id)),
		).toBe(3);
		expect(await photosChangedLines(world, site.projectId, created.id)).toBe(2);
	});

	test("repeating an add with a photo id already on the pin writes no row and no line, even at the limit", async () => {
		const { site, created } = await turnablePin(world);
		const second = await turnablePhoto(world, site.projectId);
		await addPhoto(world.manager, site.projectId, created.id, second);
		await addPhoto(
			world.manager,
			site.projectId,
			created.id,
			await turnablePhoto(world, site.projectId),
		);

		const repeat = await addPhoto(
			world.manager,
			site.projectId,
			created.id,
			second,
		);

		expect(repeat.status).toBe(201);
		expect(positions(pinSchema.parse(repeat.body))).toEqual([0, 1, 2]);
		expect(await photosChangedLines(world, site.projectId, created.id)).toBe(2);
	});

	test("a photo id used by another pin answers 409 PIN_PHOTO_ID_TAKEN", async () => {
		const { site, created } = await turnablePin(world);
		const other = await turnablePin(world);
		const taken = {
			...(await turnablePhoto(world, site.projectId)),
			id: other.created.photos[0]!.id,
		};

		const res = await addPhoto(
			world.manager,
			site.projectId,
			created.id,
			taken,
		);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "PIN_PHOTO_ID_TAKEN" });
	});

	test("a file that is not confirmed in the project is refused with its id", async () => {
		const { site, created } = await turnablePin(world);
		const photo = await turnablePhoto(world, site.projectId);
		const missing = await newFileId(world);

		const res = await addPhoto(world.manager, site.projectId, created.id, {
			...photo,
			fileId: missing,
		});

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "FILE_NOT_READY", ids: [missing] });
		expect(
			await world.db.$count(pinPhoto, eq(pinPhoto.pinId, created.id)),
		).toBe(1);
	});

	test("replacing keeps the photo id and position, swaps the files and removes the old ones", async () => {
		const { site, created } = await turnablePin(world);
		const second = await turnablePhoto(world, site.projectId);
		await addPhoto(world.manager, site.projectId, created.id, second);
		const [first] = created.photos;
		const next = await turnablePhoto(world, site.projectId);
		const keys = await oldKeys(first!);

		const res = await replacePhoto(
			world.manager,
			site.projectId,
			created.id,
			first!.id,
			{
				fileId: next.fileId,
				thumbnailId: next.thumbnailId,
			},
		);

		expect(res.status).toBe(200);
		const pin = pinSchema.parse(res.body);
		expect(pin.photos[0]).toEqual({
			id: first!.id,
			fileId: next.fileId,
			thumbnailId: next.thumbnailId,
			position: 0,
		});
		expect(ids(pin)).toEqual([first!.id, second.id]);
		expect((await storedRow(world, next.fileId))?.usedByPin).toBe(true);
		expect((await storedRow(world, next.thumbnailId))?.usedByPin).toBe(true);
		for (const id of [first!.fileId, first!.thumbnailId]) {
			expect(await storedRow(world, id)).toBeUndefined();
		}
		expect(
			await Promise.all(keys.map((key) => objectExists(world, key))),
		).toEqual([false, false]);
		expect(await photosChangedLines(world, site.projectId, created.id)).toBe(2);
	});

	test("replacing with the files the photo already has writes nothing", async () => {
		const { site, created } = await turnablePin(world);
		const [first] = created.photos;

		const res = await replacePhoto(
			world.manager,
			site.projectId,
			created.id,
			first!.id,
			{
				fileId: first!.fileId,
				thumbnailId: first!.thumbnailId,
			},
		);

		expect(res.status).toBe(200);
		expect(res.body).toEqual(created);
		expect(await photosChangedLines(world, site.projectId, created.id)).toBe(0);
	});

	test("deleting a photo compacts the positions to 0 and 1 and removes its files from storage", async () => {
		const { site, created } = await turnablePin(world);
		const second = await turnablePhoto(world, site.projectId);
		const third = await turnablePhoto(world, site.projectId);
		await addPhoto(world.manager, site.projectId, created.id, second);
		await addPhoto(world.manager, site.projectId, created.id, third);
		const [first] = created.photos;
		const keys = await oldKeys(first!);

		const res = await deletePhoto(
			world.manager,
			site.projectId,
			created.id,
			first!.id,
		);

		expect(res.status).toBe(200);
		const pin = pinSchema.parse(res.body);
		expect(ids(pin)).toEqual([second.id, third.id]);
		expect(positions(pin)).toEqual([0, 1]);
		expect(
			await Promise.all(
				[first!.fileId, first!.thumbnailId].map((id) => storedRow(world, id)),
			),
		).toEqual([undefined, undefined]);
		expect(
			await Promise.all(keys.map((key) => objectExists(world, key))),
		).toEqual([false, false]);
		expect(
			(await filesOf(world, pin)).map(({ object }) => object !== null),
		).toEqual([true, true, true, true]);
	});

	test("the last photo cannot be deleted", async () => {
		const { site, created } = await turnablePin(world);

		const res = await deletePhoto(
			world.manager,
			site.projectId,
			created.id,
			created.photos[0]!.id,
		);

		expect(res.status).toBe(409);
		expect(res.body).toMatchObject({ code: "PIN_PHOTO_LAST" });
		const kept = await world.manager.agent.get(
			pinPath(site.projectId, created.id),
		);
		expect(kept.body).toEqual(created);
	});

	test("a photo that is not on this pin answers 404 PIN_PHOTO_NOT_FOUND on every route that names one", async () => {
		const setup = await turnablePin(world);
		const { site, created } = setup;
		const sibling = await siblingPin(world, setup);
		const foreign = sibling.photos[0]!.id;
		const next = await turnablePhoto(world, site.projectId);

		const replies = await Promise.all([
			rotatePhoto(world.manager, site.projectId, created.id, foreign, 1),
			replacePhoto(world.manager, site.projectId, created.id, foreign, next),
			deletePhoto(world.manager, site.projectId, created.id, foreign),
		]);

		for (const reply of replies) {
			expect(reply.status).toBe(404);
			expect(reply.body).toMatchObject({ code: "PIN_PHOTO_NOT_FOUND" });
		}
	});
});
