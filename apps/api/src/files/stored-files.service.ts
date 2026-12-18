import {
	FILE_NOT_READY,
	type FilePurpose,
	type StoredFile,
} from "@bluprint/shared";
import { Propagation, Transactional } from "@nestjs-cls/transactional";
import { Injectable, Logger } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { FilesRepository } from "./files.repository";
import { ObjectStorage } from "./storage/object-storage";
import { toStoredFile } from "./stored-file";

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

	async readUrls(
		projectId: string,
		fileIds: readonly string[],
	): Promise<Map<string, string>> {
		if (fileIds.length === 0) return new Map();
		const files = await this.files.storageKeys(projectId, [
			...new Set(fileIds),
		]);
		return new Map(
			await Promise.all(
				files.map(
					async ({ id, storageKey }) =>
						[id, await this.storage.createReadUrl(storageKey)] as const,
				),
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
