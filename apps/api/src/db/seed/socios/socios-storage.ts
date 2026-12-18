import type { ObjectStorage } from "../../../files/storage/object-storage";

const UPLOAD_CONCURRENCY = 8;

export interface StorageUpload {
	key: string;
	contentType: string;
	bytes: Uint8Array;
}

export class SeedStorage {
	readonly written: string[] = [];

	constructor(private readonly storage: ObjectStorage) {}

	async putAll(uploads: StorageUpload[]): Promise<void> {
		const queue = [...uploads];
		const worker = async () => {
			for (let next = queue.shift(); next; next = queue.shift()) {
				await this.put(next);
			}
		};
		await Promise.all(
			Array.from({ length: UPLOAD_CONCURRENCY }, () => worker()),
		);
	}

	async removeAll(keys: string[]): Promise<string[]> {
		const failed: string[] = [];
		const queue = [...new Set(keys)];
		const worker = async () => {
			for (let key = queue.shift(); key; key = queue.shift()) {
				try {
					await this.storage.remove(key);
				} catch {
					failed.push(key);
				}
			}
		};
		await Promise.all(
			Array.from({ length: UPLOAD_CONCURRENCY }, () => worker()),
		);
		return failed;
	}

	private async put({ key, contentType, bytes }: StorageUpload): Promise<void> {
		const response = await fetch(
			await this.storage.createUploadUrl(key, contentType),
			{
				method: "PUT",
				headers: { "Content-Type": contentType },
				body: bytes,
			},
		);
		if (!response.ok) {
			throw new Error(`Storing "${key}" answered ${response.status}.`);
		}
		this.written.push(key);
	}
}
