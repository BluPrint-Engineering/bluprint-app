import type { FilePurpose } from "@bluprint/shared";
import { storedFile } from "../../../files/stored-file.entity";
import { confirmedKey } from "../../../files/file-keys";
import { uuidV7 } from "../../../profile/photo/uuid-v7";
import type { Database } from "../../database.module";
import type { Asset } from "./socios-assets";
import type { SeedStorage, StorageUpload } from "./socios-storage";

type NewFile = typeof storedFile.$inferInsert;

export interface FileBatch {
	add: (
		purpose: FilePurpose,
		asset: Asset,
		uploadedBy: string,
		uploadedAt: Date,
		usedByPin?: boolean,
	) => string;
	flush: () => Promise<void>;
}

export function newFileBatch(
	db: Pick<Database, "insert">,
	storage: SeedStorage,
	projectId: string,
): FileBatch {
	const rows: NewFile[] = [];
	const uploads: StorageUpload[] = [];
	return {
		add(purpose, asset, uploadedBy, uploadedAt, usedByPin = false) {
			const id = uuidV7(uploadedAt.getTime());
			const storageKey = confirmedKey({ projectId, id });
			rows.push({
				id,
				projectId,
				purpose,
				storageKey,
				contentType: asset.contentType,
				size: asset.bytes.length,
				width: asset.width,
				height: asset.height,
				state: "ready",
				uploadedBy,
				linkIssuedAt: uploadedAt,
				uploadedAt,
				usedByPin,
			});
			uploads.push({
				key: storageKey,
				contentType: asset.contentType,
				bytes: asset.bytes,
			});
			return id;
		},
		async flush() {
			const stored = rows.splice(0);
			await storage.putAll(uploads.splice(0));
			for (let start = 0; start < stored.length; start += 500) {
				await db.insert(storedFile).values(stored.slice(start, start + 500));
			}
		},
	};
}
