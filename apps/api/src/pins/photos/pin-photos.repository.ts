import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, eq } from "drizzle-orm";
import { DatabaseAdapter } from "../../db/database.module";
import { pinPhoto } from "../pin-photo.entity";

@Injectable()
export class PinPhotosRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async setFiles(
		projectId: string,
		photoId: string,
		fileId: string,
		thumbnailId: string,
	): Promise<void> {
		await this.txHost.tx
			.update(pinPhoto)
			.set({ fileId, thumbnailId })
			.where(and(eq(pinPhoto.id, photoId), eq(pinPhoto.projectId, projectId)));
	}

	async remove(projectId: string, photoId: string): Promise<void> {
		await this.txHost.tx
			.delete(pinPhoto)
			.where(and(eq(pinPhoto.id, photoId), eq(pinPhoto.projectId, projectId)));
	}

	async setPosition(
		projectId: string,
		photoId: string,
		position: number,
	): Promise<void> {
		await this.txHost.tx
			.update(pinPhoto)
			.set({ position })
			.where(and(eq(pinPhoto.id, photoId), eq(pinPhoto.projectId, projectId)));
	}
}
