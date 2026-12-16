import type { StoredFile } from "@bluprint/shared";
import type { StoredFileRow } from "./files.repository";

export function toStoredFile(row: StoredFileRow): StoredFile {
	if (row.width === null || row.height === null) {
		throw new Error(`File ${row.id} is not ready, so it has no dimensions.`);
	}

	return {
		id: row.id,
		purpose: row.purpose,
		contentType: row.contentType,
		size: row.size,
		width: row.width,
		height: row.height,
	};
}
