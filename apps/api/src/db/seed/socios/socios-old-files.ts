import { user } from "../../../auth/auth.entity";
import { confirmedKey } from "../../../files/file-keys";
import { storedFile } from "../../../files/stored-file.entity";
import {
	photoIdOf,
	photoKey,
	uploadKey,
} from "../../../profile/photo/profile-photo-keys";
import type { Database } from "../../database.module";

export async function collectStoredKeys(
	db: Pick<Database, "select">,
): Promise<string[]> {
	const files = await db
		.select({
			id: storedFile.id,
			projectId: storedFile.projectId,
			storageKey: storedFile.storageKey,
		})
		.from(storedFile);
	const accounts = await db
		.select({ id: user.id, image: user.image })
		.from(user);
	return [
		...files.flatMap((file) => [file.storageKey, confirmedKey(file)]),
		...accounts.flatMap((account) => {
			const photoId = photoIdOf(account.image);
			return [
				uploadKey(account.id),
				...(photoId === null ? [] : [photoKey(photoId)]),
			];
		}),
	];
}
