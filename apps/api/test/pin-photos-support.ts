import {
	type AddPinPhoto,
	type Pin,
	pinSchema,
	type ReplacePinPhoto,
} from "@bluprint/shared";
import { and, eq } from "drizzle-orm";
import { pinEvent } from "../src/db/schema";
import type { Person } from "./auth-support";
import {
	type FilesWorld,
	newFileId,
	storedRow,
	uploadConfirmed,
} from "./files-support";
import { FIXTURES } from "./fixtures/files-fixtures";
import { createPin, pinInput, pinPath, pinSite } from "./pins-support";

export const photosPath = (projectId: string, pinId: string) =>
	`${pinPath(projectId, pinId)}/photos`;
export const photoPath = (projectId: string, pinId: string, photoId: string) =>
	`${photosPath(projectId, pinId)}/${photoId}`;

export const addPhoto = (
	person: Person,
	projectId: string,
	pinId: string,
	body: AddPinPhoto,
) => person.agent.post(photosPath(projectId, pinId)).send(body);
export const rotatePhoto = (
	person: Person,
	projectId: string,
	pinId: string,
	photoId: string,
	quarterTurns: number,
) =>
	person.agent
		.post(`${photoPath(projectId, pinId, photoId)}/rotate`)
		.send({ quarterTurns });
export const replacePhoto = (
	person: Person,
	projectId: string,
	pinId: string,
	photoId: string,
	body: ReplacePinPhoto,
) =>
	person.agent
		.post(`${photoPath(projectId, pinId, photoId)}/replace`)
		.send(body);
export const deletePhoto = (
	person: Person,
	projectId: string,
	pinId: string,
	photoId: string,
) => person.agent.delete(photoPath(projectId, pinId, photoId));

export async function turnablePhoto(
	world: FilesWorld,
	projectId: string,
	fixture: string = FIXTURES.turnableJpeg.name,
	thumbnailFixture: string = fixture,
): Promise<AddPinPhoto> {
	const file = await uploadConfirmed(
		world,
		world.manager,
		projectId,
		fixture,
		"pin_photo",
		"image/jpeg",
	);
	const thumbnail = await uploadConfirmed(
		world,
		world.manager,
		projectId,
		thumbnailFixture,
		"thumbnail",
		"image/jpeg",
	);
	return {
		id: await newFileId(world),
		fileId: file.id,
		thumbnailId: thumbnail.id,
	};
}

export async function turnablePin(
	world: FilesWorld,
	author = world.manager,
	thumbnailFixture?: string,
) {
	const setup = await pinSite(world);
	setup.input.photos = [
		await turnablePhoto(
			world,
			setup.site.projectId,
			FIXTURES.turnableJpeg.name,
			thumbnailFixture,
		),
	];
	const post = await createPin(author, setup.site.projectId, setup.input);
	expect(post.status).toBe(201);
	return { ...setup, created: pinSchema.parse(post.body) };
}

export async function photosChangedLines(
	world: FilesWorld,
	projectId: string,
	pinId: string,
): Promise<number> {
	return world.db.$count(
		pinEvent,
		and(
			eq(pinEvent.projectId, projectId),
			eq(pinEvent.pinId, pinId),
			eq(pinEvent.type, "photos_changed"),
		),
	);
}

export async function filesOf(world: FilesWorld, pin: Pin) {
	return Promise.all(
		pin.photos
			.flatMap(({ fileId, thumbnailId }) => [fileId, thumbnailId])
			.map(async (id) => {
				const row = await storedRow(world, id);
				return {
					id,
					row,
					object: row ? await world.storage.getSize(row.storageKey) : null,
				};
			}),
	);
}

export async function siblingPin(
	world: FilesWorld,
	setup: Awaited<ReturnType<typeof turnablePin>>,
) {
	const input = await pinInput(
		world,
		setup.site.projectId,
		setup.plan.id,
		setup.site.eletrica,
	);
	input.photos = [await turnablePhoto(world, setup.site.projectId)];
	const post = await createPin(world.manager, setup.site.projectId, input);
	expect(post.status).toBe(201);
	return pinSchema.parse(post.body);
}

export async function objectExists(
	world: FilesWorld,
	storageKey: string,
): Promise<boolean> {
	return (await world.storage.getSize(storageKey)) !== null;
}
