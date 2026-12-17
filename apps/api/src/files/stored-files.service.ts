import {
	FILE_NOT_READY,
	type FilePurpose,
	type StoredFile,
} from "@bluprint/shared";
import { randomUUID } from "node:crypto";
import { Propagation, Transactional } from "@nestjs-cls/transactional";
import { Injectable, Logger } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { confirmedKey } from "./file-keys";
import { FilesRepository } from "./files.repository";
import { readImageHeader } from "./inspection/image-header";
import { ObjectStorage, UNDER_LOCK_TIMEOUT_MS } from "./storage/object-storage";
import { toStoredFile } from "./stored-file";

export interface DerivedFile {
	id: string;
	storageKey: string;
}

@Injectable()
export class StoredFilesService {
	private readonly logger = new Logger(StoredFilesService.name);

	constructor(
		private readonly files: FilesRepository,
		private readonly storage: ObjectStorage,
	) {}

	async requireReady(
		projectId: string,
		fileIds: readonly string[],
		purpose: FilePurpose,
	): Promise<StoredFile[]> {
		const distinct = [...new Set(fileIds)];
		const found = new Map(
			(await this.files.findReady(projectId, distinct, purpose)).map((row) => [
				row.id,
				toStoredFile(row),
			]),
		);

		const notReady = distinct.filter((id) => !found.has(id));
		if (notReady.length > 0) {
			throw new ProblemException({
				status: 409,
				code: FILE_NOT_READY,
				detail: `Not a confirmed ${purpose} of this project: ${notReady.join(", ")}.`,
				ids: notReady,
			});
		}

		return distinct.map((id) => found.get(id)!);
	}

	@Transactional(Propagation.Mandatory)
	async derive(
		userId: string,
		projectId: string,
		fileId: string,
		transform: (bytes: Uint8Array) => Uint8Array,
	): Promise<DerivedFile> {
		const signal = AbortSignal.timeout(UNDER_LOCK_TIMEOUT_MS);
		const source = await this.files.findInProject(projectId, fileId);
		const bytes = source && (await this.storage.get(source.storageKey, signal));
		if (!source || !bytes)
			throw new Error(`File ${fileId} has no bytes to derive from.`);

		const derived = transform(bytes);
		const header = readImageHeader(derived);
		if (header?.contentType !== source.contentType) {
			throw new Error(
				`The file derived from ${fileId} is not a ${source.contentType}.`,
			);
		}
		const id = randomUUID();
		const storageKey = confirmedKey({ projectId, id });
		await this.storage.put(storageKey, derived, source.contentType, signal);
		await this.files.insertReady({
			id,
			projectId,
			purpose: source.purpose,
			storageKey,
			contentType: source.contentType,
			size: derived.length,
			width: header.width,
			height: header.height,
			state: "ready",
			uploadedBy: userId,
			uploadedAt: new Date(),
			usedByPin: true,
		});

		return { id, storageKey };
	}

	async discard(storageKeys: readonly string[]): Promise<void> {
		await Promise.allSettled(
			storageKeys.map((key) =>
				this.storage.remove(key, AbortSignal.timeout(UNDER_LOCK_TIMEOUT_MS)),
			),
		);
	}

	@Transactional(Propagation.Mandatory)
	async markUsedByPin(
		projectId: string,
		fileIds: readonly string[],
	): Promise<void> {
		await this.files.markUsedByPin(projectId, [...new Set(fileIds)]);
	}

	@Transactional(Propagation.Never)
	async remove(projectId: string, fileIds: readonly string[]): Promise<void> {
		const keys = await this.files.delete(projectId, [...new Set(fileIds)]);
		const removals = await Promise.allSettled(
			keys.map((key) => this.storage.remove(key)),
		);

		removals.forEach((removal, index) => {
			if (removal.status === "rejected") {
				this.logger.warn(
					`Removing ${keys[index]} from storage failed after its record was deleted: ${String(removal.reason)}`,
				);
			}
		});
	}
}
