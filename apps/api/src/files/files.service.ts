import {
	type CreateFileUpload,
	FILE_ID_TAKEN,
	FILE_INVALID,
	FILE_NOT_FOUND,
	FILE_NOT_UPLOADED,
	type FileUpload,
	type StoredFile,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { Injectable, Logger } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { ProjectsRepository } from "../projects/projects.repository";
import { ProjectsService } from "../projects/projects.service";
import { UnitsService } from "../units/units.service";
import { confirmedKey, uploadKey } from "./file-keys";
import {
	FilesRepository,
	type LeftoverFile,
	type StoredFileRow,
} from "./files.repository";
import { checkImage, checkSize, HEADER_BYTES } from "./inspection/check-upload";
import { ObjectStorage } from "./storage/object-storage";
import { toStoredFile } from "./stored-file";

const LEFTOVER_CLEANUP_BATCH = 50;
const REMOVAL_UNDER_LOCK_TIMEOUT_MS = 5_000;

function fileNotFound(): ProblemException {
	return new ProblemException({
		status: 404,
		code: FILE_NOT_FOUND,
		detail: "The file does not exist or is not visible to the caller.",
	});
}

function fileNotUploaded(): ProblemException {
	return new ProblemException({
		status: 409,
		code: FILE_NOT_UPLOADED,
		detail: "The file was not uploaded yet.",
	});
}

@Injectable()
export class FilesService {
	private readonly logger = new Logger(FilesService.name);

	constructor(
		private readonly projects: ProjectsService,
		private readonly visibleProjects: ProjectsRepository,
		private readonly units: UnitsService,
		private readonly files: FilesRepository,
		private readonly storage: ObjectStorage,
	) {}

	async requestUpload(
		userId: string,
		projectId: string,
		request: CreateFileUpload,
	): Promise<FileUpload> {
		const file = await this.claim(userId, projectId, request);
		await this.removeStalePending(projectId);
		await this.removeUnusedPinFiles(projectId);

		return {
			id: file.id,
			uploadUrl:
				file.state === "pending"
					? await this.storage.createUploadUrl(
							uploadKey(file),
							file.contentType,
						)
					: null,
		};
	}

	async confirm(
		userId: string,
		projectId: string,
		fileId: string,
	): Promise<StoredFile> {
		await this.beginWrite(userId, projectId);
		const file = await this.files.findInProject(projectId, fileId);
		if (!file) throw fileNotFound();
		if (file.state === "ready") return toStoredFile(file);

		const upload = uploadKey(file);
		if (await this.storage.copy(upload, file.storageKey)) {
			await this.storage.remove(upload);
		}
		const size = await this.storage.getSize(file.storageKey);
		if (size === null) throw fileNotUploaded();
		const wrongSize = checkSize(size);
		if (wrongSize) return this.refuse(file, wrongSize);

		const firstBytes = await this.storage.getFirstBytes(
			file.storageKey,
			HEADER_BYTES,
		);
		if (firstBytes === null) throw fileNotUploaded();
		const image = checkImage(firstBytes, file.contentType);
		if (!image.ok) return this.refuse(file, image.detail);

		const ready =
			(await this.files.markReady(file.id, {
				size,
				width: image.width,
				height: image.height,
			})) ?? (await this.files.findInProject(projectId, fileId));
		if (!ready) throw fileNotFound();

		return toStoredFile(ready);
	}

	async readUrl(userId: string, fileId: string): Promise<string> {
		const file = await this.files.find(fileId);
		if (file?.state !== "ready") throw fileNotFound();
		if (!(await this.visibleProjects.findVisible(userId, file.projectId))) {
			throw fileNotFound();
		}

		return this.storage.createReadUrl(file.storageKey);
	}

	private async refuse(file: StoredFileRow, detail: string): Promise<never> {
		await this.storage.remove(file.storageKey);
		await this.files.deletePending(file.id);
		throw new ProblemException({
			status: 400,
			code: FILE_INVALID,
			detail: `${detail} The file was deleted.`,
		});
	}

	@Transactional()
	private async claim(
		userId: string,
		projectId: string,
		request: CreateFileUpload,
	): Promise<StoredFileRow> {
		await this.beginWrite(userId, projectId);
		const claimed = await this.files.claimPending({
			...request,
			projectId,
			uploadedBy: userId,
			storageKey: confirmedKey({ projectId, id: request.id }),
		});
		if (claimed) return claimed;

		const existing = await this.files.find(request.id);
		if (existing?.projectId !== projectId) {
			throw new ProblemException({
				status: 409,
				code: FILE_ID_TAKEN,
				detail: "The file id is already taken.",
			});
		}

		return existing;
	}

	@Transactional()
	private async beginWrite(userId: string, projectId: string): Promise<void> {
		await this.projects.findVisible(userId, projectId);
		await this.units.lockEditable(projectId);
	}

	private async removeStalePending(projectId: string): Promise<void> {
		const stale = await this.files.stalePending(
			projectId,
			LEFTOVER_CLEANUP_BATCH,
		);
		await this.files.deleteStale(
			projectId,
			await this.removeObjects(projectId, stale),
		);
	}

	private async removeUnusedPinFiles(projectId: string): Promise<void> {
		const unused = await this.files.unusedPinFiles(
			projectId,
			LEFTOVER_CLEANUP_BATCH,
		);
		if (unused.length === 0) return;
		await this.removeStillUnused(
			projectId,
			unused.map(({ id }) => id),
		);
	}

	@Transactional()
	private async removeStillUnused(
		projectId: string,
		fileIds: string[],
	): Promise<void> {
		await this.units.lockProject(projectId);
		const unused = await this.files.unusedPinFiles(
			projectId,
			fileIds.length,
			fileIds,
		);
		await this.files.deleteUnusedPinFiles(
			projectId,
			await this.removeObjects(
				projectId,
				unused,
				AbortSignal.timeout(REMOVAL_UNDER_LOCK_TIMEOUT_MS),
			),
		);
	}

	private async removeObjects(
		projectId: string,
		files: LeftoverFile[],
		signal?: AbortSignal,
	): Promise<string[]> {
		const removals = await Promise.allSettled(
			files.map((file) =>
				Promise.all([
					this.storage.remove(uploadKey({ ...file, projectId }), signal),
					this.storage.remove(file.storageKey, signal),
				]),
			),
		);

		return files
			.filter((file, index) => {
				const removal = removals[index]!;
				if (removal.status === "fulfilled") return true;
				this.logger.warn(
					`Removing the left-over file ${file.id} from storage failed, kept for the next request: ${String(removal.reason)}`,
				);
				return false;
			})
			.map(({ id }) => id);
	}
}
