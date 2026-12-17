import type { PinStatus, UpdatePin } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, eq, inArray, or } from "drizzle-orm";
import { DatabaseAdapter } from "../../db/database.module";
import { location } from "../../structure/location.entity";
import { pinPhoto } from "../pin-photo.entity";
import { pin } from "../pin.entity";

@Injectable()
export class PinChangesRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async find(projectId: string, id: string) {
		const [found] = await this.txHost.tx
			.select({
				status: pin.status,
				createdBy: pin.createdBy,
				title: pin.title,
				description: pin.description,
				disciplineId: pin.disciplineId,
				roomId: pin.roomId,
				contractorId: pin.contractorId,
				locationId: pin.locationId,
				locationType: location.type,
			})
			.from(pin)
			.innerJoin(location, eq(location.id, pin.locationId))
			.where(and(eq(pin.id, id), eq(pin.projectId, projectId)));
		return found;
	}

	async update(
		projectId: string,
		id: string,
		fields: UpdatePin,
		at: Date,
	): Promise<void> {
		await this.txHost.tx
			.update(pin)
			.set({ ...fields, updatedAt: at })
			.where(and(eq(pin.id, id), eq(pin.projectId, projectId)));
	}

	async setStatus(
		projectId: string,
		id: string,
		status: PinStatus,
		userId: string,
		at: Date,
	): Promise<void> {
		const completed = status === "completed";
		await this.txHost.tx
			.update(pin)
			.set({
				status,
				completedBy: completed ? userId : null,
				completedAt: completed ? at : null,
				updatedAt: at,
			})
			.where(and(eq(pin.id, id), eq(pin.projectId, projectId)));
	}

	async delete(projectId: string, id: string): Promise<string[]> {
		const photos = await this.txHost.tx
			.delete(pinPhoto)
			.where(and(eq(pinPhoto.pinId, id), eq(pinPhoto.projectId, projectId)))
			.returning({
				fileId: pinPhoto.fileId,
				thumbnailId: pinPhoto.thumbnailId,
			});
		await this.txHost.tx
			.delete(pin)
			.where(and(eq(pin.id, id), eq(pin.projectId, projectId)));

		return photos.flatMap(({ fileId, thumbnailId }) => [fileId, thumbnailId]);
	}

	async referencedFiles(
		projectId: string,
		fileIds: string[],
	): Promise<Set<string>> {
		if (fileIds.length === 0) return new Set();
		const rows = await this.txHost.tx
			.select({
				fileId: pinPhoto.fileId,
				thumbnailId: pinPhoto.thumbnailId,
			})
			.from(pinPhoto)
			.where(
				and(
					eq(pinPhoto.projectId, projectId),
					or(
						inArray(pinPhoto.fileId, fileIds),
						inArray(pinPhoto.thumbnailId, fileIds),
					),
				),
			);
		return new Set(
			rows.flatMap(({ fileId, thumbnailId }) => [fileId, thumbnailId]),
		);
	}
}
