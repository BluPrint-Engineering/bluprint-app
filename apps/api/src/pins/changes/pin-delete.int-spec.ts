import { pinSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import { storedRow, useFilesWorld } from "../../../test/files-support";
import {
	createdPin,
	createPin,
	deletePin,
	pinInput,
	pinPath,
	pinPhotoInput,
	pinSite,
} from "../../../test/pins-support";
import {
	contentMarks,
	lastActivity,
	LONG_AGO,
	setActivityLongAgo,
} from "../../../test/plans-support";
import { pinPhoto } from "../../db/schema";

const world = useFilesWorld();

async function stillStored(fileId: string) {
	const row = await storedRow(world, fileId);
	return {
		row: row !== undefined,
		object:
			row !== undefined &&
			(await world.storage.getSize(row.storageKey)) !== null,
	};
}

describe("#484: deleting a pin", () => {
	test("removes the pin, its photo rows, and every photo and thumbnail from storage", async () => {
		const { site, input } = await pinSite(world);
		input.photos.push(await pinPhotoInput(world, site.projectId));
		expect((await createPin(world.manager, site.projectId, input)).status).toBe(
			201,
		);
		const fileIds = input.photos.flatMap(({ fileId, thumbnailId }) => [
			fileId,
			thumbnailId,
		]);
		const keys = await Promise.all(
			fileIds.map(async (id) => (await storedRow(world, id))!.storageKey),
		);
		await setActivityLongAgo(world, site.projectId);

		const res = await deletePin(world.manager, site.projectId, input.id);

		expect(res.status).toBe(204);
		const get = await world.manager.agent.get(
			pinPath(site.projectId, input.id),
		);
		expect(get.status).toBe(404);
		expect(get.body).toMatchObject({ code: "PIN_NOT_FOUND" });
		expect(await world.db.$count(pinPhoto, eq(pinPhoto.pinId, input.id))).toBe(
			0,
		);
		expect(
			await Promise.all(fileIds.map((id) => storedRow(world, id))),
		).toEqual(fileIds.map(() => undefined));
		expect(
			await Promise.all(keys.map((key) => world.storage.getSize(key))),
		).toEqual(keys.map(() => null));
		expect(await lastActivity(world, site.projectId)).not.toEqual(LONG_AGO);
	});

	test("the next pin at the location takes a new number and the location stays marked as used", async () => {
		const { site, plan, input } = await pinSite(world);
		const second = await pinInput(
			world,
			site.projectId,
			plan.id,
			site.eletrica,
		);
		for (const body of [input, second]) {
			expect(
				(await createPin(world.manager, site.projectId, body)).status,
			).toBe(201);
		}

		const res = await deletePin(world.manager, site.projectId, second.id);
		const next = await createPin(
			world.manager,
			site.projectId,
			await pinInput(world, site.projectId, plan.id, site.hidraulica),
		);

		expect(res.status).toBe(204);
		expect(next.status).toBe(201);
		expect(next.body).toMatchObject({ number: 3, locationId: site.unit901 });
		expect(await contentMarks(world, [site.unit901])).toEqual({
			[site.unit901]: true,
		});
	});

	test("keeps a file another pin still shows", async () => {
		const { site, plan, input, created } = await createdPin(world);
		const [shared] = created.photos;
		const other = await pinInput(world, site.projectId, plan.id, site.eletrica);
		other.photos = [
			{
				...other.photos[0]!,
				fileId: shared!.fileId,
				thumbnailId: shared!.thumbnailId,
			},
		];
		expect((await createPin(world.manager, site.projectId, other)).status).toBe(
			201,
		);

		const res = await deletePin(world.manager, site.projectId, input.id);

		expect(res.status).toBe(204);
		expect(
			await Promise.all([
				stillStored(shared!.fileId),
				stillStored(shared!.thumbnailId),
			]),
		).toEqual([
			{ row: true, object: true },
			{ row: true, object: true },
		]);
		const kept = await world.manager.agent.get(
			pinPath(site.projectId, other.id),
		);
		expect(kept.status).toBe(200);
		expect(pinSchema.parse(kept.body).photos).toHaveLength(1);
	});
});
