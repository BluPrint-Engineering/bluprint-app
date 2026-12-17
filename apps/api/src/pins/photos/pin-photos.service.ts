import {
	type AddPinPhoto,
	type Pin,
	PIN_PHOTO_ID_TAKEN,
	PIN_PHOTO_LAST,
	PIN_PHOTO_LIMIT,
	PIN_PHOTO_LIMIT_REACHED,
	PIN_PHOTO_NOT_FOUND,
	PIN_PHOTO_NOT_ROTATABLE,
	type ReplacePinPhoto,
	type RotatePinPhoto,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import {
	type DerivedFile,
	StoredFilesService,
} from "../../files/stored-files.service";
import { ProjectsService } from "../../projects/projects.service";
import { PinChangesRepository } from "../changes/pin-changes.repository";
import { PinChangesService } from "../changes/pin-changes.service";
import { PinEventsRepository } from "../events/pin-events.repository";
import { pinProblem } from "../pin-problems";
import { PinsRepository } from "../pins.repository";
import { PinsService } from "../pins.service";
import { rotateJpeg } from "./jpeg/rotate-jpeg";
import { UnrotatableImage } from "./jpeg/unrotatable";
import { PinPhotosRepository } from "./pin-photos.repository";

type PhotoRow = Awaited<ReturnType<PinsRepository["photosOf"]>>[number];

@Injectable()
export class PinPhotosService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly changes: PinChangesService,
		private readonly changeRows: PinChangesRepository,
		private readonly pins: PinsService,
		private readonly pinRows: PinsRepository,
		private readonly photoRows: PinPhotosRepository,
		private readonly events: PinEventsRepository,
		private readonly files: StoredFilesService,
	) {}

	@Transactional()
	async add(
		userId: string,
		projectId: string,
		pinId: string,
		input: AddPinPhoto,
	): Promise<Pin> {
		await this.changes.beginWrite(userId, projectId, pinId);
		const photos = await this.pinRows.photosOf(projectId, pinId);
		if (photos.some(({ id }) => id === input.id)) {
			return this.pins.readInProject(projectId, pinId);
		}
		if (photos.length >= PIN_PHOTO_LIMIT) {
			throw pinProblem(PIN_PHOTO_LIMIT_REACHED);
		}

		await this.requireReady(projectId, input);
		const inserted = await this.pinRows.insertPhotos([
			{ ...input, projectId, pinId, position: photos.length },
		]);
		if (!inserted) throw pinProblem(PIN_PHOTO_ID_TAKEN);
		await this.files.markUsedByPin(projectId, [
			input.fileId,
			input.thumbnailId,
		]);
		await this.record(userId, projectId, pinId);

		return this.pins.readInProject(projectId, pinId);
	}

	async rotate(
		userId: string,
		projectId: string,
		pinId: string,
		photoId: string,
		{ quarterTurns }: RotatePinPhoto,
	): Promise<Pin> {
		const retired = await this.rotateRows(
			userId,
			projectId,
			pinId,
			photoId,
			quarterTurns,
		);
		await this.files.remove(projectId, retired);

		return this.pins.readInProject(projectId, pinId);
	}

	async replace(
		userId: string,
		projectId: string,
		pinId: string,
		photoId: string,
		input: ReplacePinPhoto,
	): Promise<Pin> {
		const retired = await this.replaceRows(
			userId,
			projectId,
			pinId,
			photoId,
			input,
		);
		await this.files.remove(projectId, retired);

		return this.pins.readInProject(projectId, pinId);
	}

	async remove(
		userId: string,
		projectId: string,
		pinId: string,
		photoId: string,
	): Promise<Pin> {
		const retired = await this.removeRows(userId, projectId, pinId, photoId);
		await this.files.remove(projectId, retired);

		return this.pins.readInProject(projectId, pinId);
	}

	@Transactional()
	private async rotateRows(
		userId: string,
		projectId: string,
		pinId: string,
		photoId: string,
		quarterTurns: RotatePinPhoto["quarterTurns"],
	): Promise<string[]> {
		await this.changes.beginWrite(userId, projectId, pinId);
		const photo = await this.requirePhoto(projectId, pinId, photoId);

		const derived: DerivedFile[] = [];
		try {
			for (const fileId of [photo.fileId, photo.thumbnailId]) {
				derived.push(
					await this.files.derive(userId, projectId, fileId, (bytes) =>
						rotateJpeg(bytes, quarterTurns),
					),
				);
			}
			await this.photoRows.setFiles(
				projectId,
				photo.id,
				derived[0]!.id,
				derived[1]!.id,
			);
			await this.record(userId, projectId, pinId);
		} catch (error) {
			await this.files.discard(derived.map(({ storageKey }) => storageKey));
			if (error instanceof UnrotatableImage) {
				throw pinProblem(PIN_PHOTO_NOT_ROTATABLE);
			}
			throw error;
		}

		return this.unreferenced(projectId, [photo.fileId, photo.thumbnailId]);
	}

	@Transactional()
	private async replaceRows(
		userId: string,
		projectId: string,
		pinId: string,
		photoId: string,
		input: ReplacePinPhoto,
	): Promise<string[]> {
		await this.changes.beginWrite(userId, projectId, pinId);
		const photo = await this.requirePhoto(projectId, pinId, photoId);
		if (
			photo.fileId === input.fileId &&
			photo.thumbnailId === input.thumbnailId
		) {
			return [];
		}

		await this.requireReady(projectId, input);
		await this.photoRows.setFiles(
			projectId,
			photo.id,
			input.fileId,
			input.thumbnailId,
		);
		await this.files.markUsedByPin(projectId, [
			input.fileId,
			input.thumbnailId,
		]);
		await this.record(userId, projectId, pinId);

		return this.unreferenced(projectId, [photo.fileId, photo.thumbnailId]);
	}

	@Transactional()
	private async removeRows(
		userId: string,
		projectId: string,
		pinId: string,
		photoId: string,
	): Promise<string[]> {
		const { role, found } = await this.changes.beginWrite(
			userId,
			projectId,
			pinId,
		);
		const photos = await this.pinRows.photosOf(projectId, pinId);
		const photo = photos.find(({ id }) => id === photoId);
		if (!photo) throw pinProblem(PIN_PHOTO_NOT_FOUND);
		if (role === "assistant" && found.createdBy !== userId) {
			throw new ForbiddenException();
		}
		if (photos.length === 1) throw pinProblem(PIN_PHOTO_LAST);

		await this.photoRows.remove(projectId, photo.id);
		for (const [position, later] of photos
			.filter(({ id }) => id !== photo.id)
			.entries()) {
			if (later.position !== position) {
				await this.photoRows.setPosition(projectId, later.id, position);
			}
		}
		await this.record(userId, projectId, pinId);

		return this.unreferenced(projectId, [photo.fileId, photo.thumbnailId]);
	}

	private async requirePhoto(
		projectId: string,
		pinId: string,
		photoId: string,
	): Promise<PhotoRow> {
		const photo = (await this.pinRows.photosOf(projectId, pinId)).find(
			({ id }) => id === photoId,
		);
		if (!photo) throw pinProblem(PIN_PHOTO_NOT_FOUND);

		return photo;
	}

	private async requireReady(
		projectId: string,
		{ fileId, thumbnailId }: ReplacePinPhoto,
	): Promise<void> {
		await this.files.requireReady(projectId, [fileId], "pin_photo");
		await this.files.requireReady(projectId, [thumbnailId], "thumbnail");
	}

	private async unreferenced(
		projectId: string,
		fileIds: string[],
	): Promise<string[]> {
		const kept = await this.changeRows.referencedFiles(projectId, fileIds);

		return fileIds.filter((id) => !kept.has(id));
	}

	private async record(
		userId: string,
		projectId: string,
		pinId: string,
	): Promise<void> {
		const at = await this.pinRows.writeTime();
		await this.changeRows.update(projectId, pinId, {}, at);
		await this.events.insertLines(
			projectId,
			pinId,
			["photos_changed"],
			userId,
			at,
		);
		await this.projects.touchActivity(projectId, at);
	}
}
