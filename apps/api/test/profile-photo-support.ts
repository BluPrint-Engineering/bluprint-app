import { profilePhotoUploadSchema, profileSchema } from "@bluprint/shared";
import type { Person } from "./auth-support";
import {
	PROFILE_PHOTO_FIXTURES,
	profilePhotoBytes,
} from "./fixtures/files-fixtures";
import { put } from "./files-support";

export async function putProfilePhoto(
	person: Person,
	name: string,
): Promise<string> {
	const requested = await person.agent.post("/api/me/photo-uploads");
	expect(requested.status).toBe(201);
	const { uploadUrl } = profilePhotoUploadSchema.parse(requested.body);
	await put(
		uploadUrl,
		profilePhotoBytes(PROFILE_PHOTO_FIXTURES.square512.name),
		"image/jpeg",
	);
	const saved = await person.agent
		.patch("/api/me/profile")
		.send({ name, photo: "uploaded" });
	expect(saved.status).toBe(200);
	const { image } = profileSchema.parse(saved.body);
	if (!image) throw new Error("Photo save returned no image");
	return image;
}

export async function removeProfilePhoto(
	person: Person,
	name: string,
): Promise<void> {
	const removed = await person.agent
		.patch("/api/me/profile")
		.send({ name, photo: "removed" });
	expect(removed.status).toBe(200);
}
