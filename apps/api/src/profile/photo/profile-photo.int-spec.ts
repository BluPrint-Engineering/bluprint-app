import { profilePhotoUploadSchema, profileSchema } from "@bluprint/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { z } from "zod";
import { deleteAccount } from "../../../test/account-deletion-support";
import {
	createAccount,
	PASSWORD,
	type Person,
	SignUps,
} from "../../../test/auth-support";
import { SUPERTEST_CONNECTS_TO } from "../../../test/boot-app";
import {
	PROFILE_PHOTO_FIXTURES as PHOTOS,
	profilePhotoBytes,
} from "../../../test/fixtures/files-fixtures";
import { bytesBehind, put, useFilesWorld } from "../../../test/files-support";
import { expectProblem } from "../../../test/people-support";
import { user } from "../../db/schema";
import { photoIdOf, photoKey, uploadKey } from "./profile-photo-keys";
import { ProfilePhotoService } from "./profile-photo.service";

const PROFILE = "/api/me/profile";
const UPLOADS = "/api/me/photo-uploads";
const sessionSchema = z.object({
	user: z.object({ image: z.string().nullable() }),
});

let signUps: SignUps | undefined;
let maria: Person;

afterAll(async () => {
	await signUps?.removeAll();
});

const world = useFilesWorld();

beforeAll(() => {
	signUps = new SignUps(world.server, world.db);
});

beforeEach(async () => {
	maria = await createAccount(world.server, "Maria Souza");
	await signUps?.record(maria.userId);
});

async function upload(bytes: Uint8Array): Promise<void> {
	const asked = await maria.agent.post(UPLOADS);
	expect(asked.status).toBe(201);
	const { uploadUrl } = profilePhotoUploadSchema.parse(asked.body);
	await put(uploadUrl, bytes, "image/jpeg");
}

function save(photo: "uploaded" | "removed" | undefined, name = "Maria Lima") {
	return maria.agent.patch(PROFILE).send({ name, photo });
}

async function savePhoto(fixture: string): Promise<string> {
	await upload(profilePhotoBytes(fixture));
	const saved = await save("uploaded");
	expect(saved.status).toBe(200);
	return profileSchema.parse(saved.body).image!;
}

async function imageInDatabase(): Promise<string | null> {
	const found = await world.db.query.user.findFirst({
		columns: { image: true },
		where: eq(user.id, maria.userId),
	});
	return found!.image;
}

const sizeOf = (image: string) =>
	world.storage.getSize(photoKey(photoIdOf(image)!));

describe("the profile photo from link to Save", () => {
	test("an uploaded photo becomes the person's image, in the answer, the database and the session cookies", async () => {
		await upload(profilePhotoBytes(PHOTOS.square512.name));
		const saved = await save("uploaded");

		const { name, image } = profileSchema.parse(saved.body);
		expect(saved.status).toBe(200);
		expect(name).toBe("Maria Lima");
		expect(image).toMatch(/^\/api\/profile-photos\/[0-9a-f-]{36}$/);
		expect(await imageInDatabase()).toBe(image);
		expect(await world.storage.getSize(uploadKey(maria.userId))).toBeNull();

		const fresh = request.agent(world.server);
		fresh.jar.setCookies(
			saved.headers["set-cookie"] as unknown as string[],
			SUPERTEST_CONNECTS_TO,
			"/",
		);
		const read = await fresh.get("/api/auth/get-session");
		expect(sessionSchema.parse(read.body).user.image).toBe(image);
	});

	test("opening the photo redirects to its bytes, with the same link all hour", async () => {
		const image = await savePhoto(PHOTOS.square512.name);

		const first = await maria.agent.get(image);
		const second = await maria.agent.get(image);

		expect(first.status).toBe(302);
		expect(second.headers.location).toBe(first.headers.location);
		expect(await bytesBehind(first.headers.location!)).toEqual(
			profilePhotoBytes(PHOTOS.square512.name),
		);
		expect(await world.app.get(ProfilePhotoService).readUrlOf(image)).toBe(
			first.headers.location,
		);
	});

	test("anyone signed in opens a photo that is not theirs", async () => {
		const image = await savePhoto(PHOTOS.square512.name);
		const other = await createAccount(world.server, "João Pereira");
		await signUps?.record(other.userId);

		const opened = await other.agent.get(image);

		expect(opened.status).toBe(302);
	});

	test("an address that is no profile photo has no link", async () => {
		const service = world.app.get(ProfilePhotoService);

		expect(await service.readUrlOf(null)).toBeNull();
		expect(await service.readUrlOf("https://example.com/me.jpg")).toBeNull();
	});

	test("replacing the photo gives a new address and deletes the old file", async () => {
		const first = await savePhoto(PHOTOS.square512.name);
		const second = await savePhoto(PHOTOS.square256.name);

		expect(second).not.toBe(first);
		expect(await sizeOf(first)).toBeNull();
		expect(await sizeOf(second)).toBe(
			profilePhotoBytes(PHOTOS.square256.name).length,
		);
		expect(await imageInDatabase()).toBe(second);
	});

	test("a storage failure while cleaning up after the save still answers 200 with the new photo", async () => {
		const first = await savePhoto(PHOTOS.square512.name);
		await upload(profilePhotoBytes(PHOTOS.square256.name));
		const failing = jest
			.spyOn(world.storage, "remove")
			.mockRejectedValue(new Error("storage is down"));

		const saved = await save("uploaded");
		failing.mockRestore();

		const { image } = profileSchema.parse(saved.body);
		expect(saved.status).toBe(200);
		expect(image).not.toBe(first);
		expect(await imageInDatabase()).toBe(image);
	});

	test("removing the photo clears the image and deletes the file", async () => {
		const image = await savePhoto(PHOTOS.square512.name);

		const removed = await save("removed");

		expect(profileSchema.parse(removed.body).image).toBeNull();
		expect(await imageInDatabase()).toBeNull();
		expect(await sizeOf(image)).toBeNull();
	});

	test("saving only the name keeps the photo", async () => {
		const image = await savePhoto(PHOTOS.square512.name);

		const renamed = await save(undefined, "Maria Souza Lima");

		expect(profileSchema.parse(renamed.body)).toEqual({
			name: "Maria Souza Lima",
			image,
		});
		expect(await imageInDatabase()).toBe(image);
		expect(await sizeOf(image)).not.toBeNull();
	});
});

describe("what the photo check refuses", () => {
	const OVER_A_MEGABYTE = Buffer.concat([
		profilePhotoBytes(PHOTOS.square512.name),
		Buffer.alloc(1_048_576),
	]);
	const REFUSED = [
		["an empty file", Buffer.alloc(0)],
		["a PNG", profilePhotoBytes(PHOTOS.png.name)],
		["a JPEG of 512 x 400", profilePhotoBytes(PHOTOS.rectangle.name)],
		["a JPEG of 600 px a side", profilePhotoBytes(PHOTOS.tooBig.name)],
		["a JPEG over 1 MB", OVER_A_MEGABYTE],
	] as const;

	test.each(REFUSED)(
		"%s answers PHOTO_INVALID, deletes the upload and keeps the current photo",
		async (_label, bytes) => {
			const current = await savePhoto(PHOTOS.square256.name);
			await upload(bytes);

			const refused = await save("uploaded");

			expectProblem(refused, 400, "PHOTO_INVALID");
			expect(await world.storage.getSize(uploadKey(maria.userId))).toBeNull();
			expect(await imageInDatabase()).toBe(current);
			expect(await sizeOf(current)).not.toBeNull();
		},
	);

	test("saving as uploaded with nothing uploaded answers PHOTO_NOT_UPLOADED", async () => {
		const refused = await save("uploaded");

		expectProblem(refused, 409, "PHOTO_NOT_UPLOADED");
		expect(await imageInDatabase()).toBeNull();
	});

	test("a photo field outside the two values answers VALIDATION_FAILED", async () => {
		const refused = await maria.agent
			.patch(PROFILE)
			.send({ name: "Maria Lima", photo: "kept" });

		expectProblem(refused, 400, "VALIDATION_FAILED");
	});

	test("an address that is no UUID answers VALIDATION_FAILED", async () => {
		const refused = await maria.agent.get("/api/profile-photos/not-an-id");

		expectProblem(refused, 400, "VALIDATION_FAILED");
	});
});

describe("without a session", () => {
	test.each([
		["post", UPLOADS],
		["patch", PROFILE],
		["get", "/api/profile-photos/0190a000-0000-7000-8000-000000000001"],
	] as const)("%s %s answers 401", async (method, path) => {
		const res = await request(world.server)[method](path).send({});

		expect(res.status).toBe(401);
	});
});

describe("deleting the account", () => {
	test("deletes the photo and the upload from storage", async () => {
		const image = await savePhoto(PHOTOS.square512.name);
		await upload(profilePhotoBytes(PHOTOS.square256.name));

		const deleted = await deleteAccount(maria, PASSWORD);

		expect(deleted.status).toBe(204);
		expect(await sizeOf(image)).toBeNull();
		expect(await world.storage.getSize(uploadKey(maria.userId))).toBeNull();
	});

	test("a storage failure answers 500 and the account stays whole", async () => {
		const image = await savePhoto(PHOTOS.square512.name);
		const failing = jest
			.spyOn(world.storage, "remove")
			.mockRejectedValueOnce(new Error("storage is down"));

		const refused = await deleteAccount(maria, PASSWORD);
		failing.mockRestore();

		expect(refused.status).toBe(500);
		expect(await imageInDatabase()).toBe(image);
		expect(await sizeOf(image)).not.toBeNull();
	});
});
