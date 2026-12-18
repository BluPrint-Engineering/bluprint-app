import {
	PHOTO_INVALID,
	PHOTO_NOT_UPLOADED,
	type ProfilePhotoUpload,
} from "@bluprint/shared";
import { Injectable, Logger } from "@nestjs/common";
import { ProblemException } from "../../common/problems/problem.exception";
import { HEADER_BYTES } from "../../files/inspection/check-upload";
import { ObjectStorage } from "../../files/storage/object-storage";
import { checkPhotoImage, checkPhotoSize } from "./check-photo";
import { imageOf, photoIdOf, photoKey, uploadKey } from "./profile-photo-keys";
import { uuidV7 } from "./uuid-v7";

const REMOVAL_TIMEOUT_MS = 5_000;

function notUploaded(): ProblemException {
	return new ProblemException({
		status: 409,
		code: PHOTO_NOT_UPLOADED,
		detail: "No photo was uploaded through the person's upload link.",
	});
}

function invalid(detail: string): ProblemException {
	return new ProblemException({
		status: 400,
		code: PHOTO_INVALID,
		detail: `${detail} The photo was deleted.`,
	});
}

@Injectable()
export class ProfilePhotoService {
	private readonly logger = new Logger(ProfilePhotoService.name);

	constructor(private readonly storage: ObjectStorage) {}

	async requestUpload(userId: string): Promise<ProfilePhotoUpload> {
		return {
			uploadUrl: await this.storage.createUploadUrl(
				uploadKey(userId),
				"image/jpeg",
			),
		};
	}

	readUrl(photoId: string): Promise<string> {
		return this.storage.createReadUrl(photoKey(photoId));
	}

	async readUrlOf(image: string | null | undefined): Promise<string | null> {
		const photoId = photoIdOf(image);
		return photoId ? this.readUrl(photoId) : null;
	}

	// The copy is what gets checked: the person's upload link can still overwrite the upload place.
	async accept(userId: string): Promise<string> {
		const photoId = uuidV7();
		const key = photoKey(photoId);
		if (!(await this.storage.copy(uploadKey(userId), key))) {
			throw notUploaded();
		}
		try {
			await this.check(key);
		} catch (error) {
			await this.removeQuietly(key, photoId);
			if (error instanceof ProblemException && error.getStatus() === 400) {
				await this.removeQuietly(uploadKey(userId), photoId);
			}
			throw error;
		}

		return imageOf(photoId);
	}

	async discard(image: string): Promise<void> {
		const photoId = photoIdOf(image);
		if (photoId) await this.removeQuietly(photoKey(photoId), photoId);
	}

	async cleanAfterSave(
		userId: string,
		previousImage: string | null,
	): Promise<void> {
		await this.removeQuietly(uploadKey(userId), "upload");
		const previous = photoIdOf(previousImage);
		if (previous) await this.removeQuietly(photoKey(previous), previous);
	}

	async removeAllOf(userId: string, image: string | null): Promise<void> {
		const signal = AbortSignal.timeout(REMOVAL_TIMEOUT_MS);
		const photoId = photoIdOf(image);
		if (photoId) await this.storage.remove(photoKey(photoId), signal);
		await this.storage.remove(uploadKey(userId), signal);
	}

	private async check(key: string): Promise<void> {
		const size = await this.storage.getSize(key);
		if (size === null) throw notUploaded();
		const oversize = checkPhotoSize(size);
		if (oversize) throw invalid(oversize);
		const firstBytes = await this.storage.getFirstBytes(key, HEADER_BYTES);
		if (firstBytes === null) throw notUploaded();
		const unreadable = checkPhotoImage(firstBytes);
		if (unreadable) throw invalid(unreadable);
	}

	private async removeQuietly(key: string, label: string): Promise<void> {
		try {
			await this.storage.remove(key, AbortSignal.timeout(REMOVAL_TIMEOUT_MS));
		} catch (error) {
			this.logger.error(
				`Could not delete the profile photo file of ${label}`,
				error instanceof Error ? error.stack : String(error),
			);
		}
	}
}
