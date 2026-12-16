import type { FilePurpose } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { storedFile } from "./stored-file.entity";

export type StoredFileRow = typeof storedFile.$inferSelect;
type NewStoredFile = typeof storedFile.$inferInsert;

const STALE_AFTER = sql`now() - interval '1 hour'`;

@Injectable()
export class FilesRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async claimPending(
		values: NewStoredFile,
	): Promise<StoredFileRow | undefined> {
		const [claimed] = await this.txHost.tx
			.insert(storedFile)
			.values(values)
			.onConflictDoUpdate({
				target: storedFile.id,
				set: {
					purpose: values.purpose,
					contentType: values.contentType,
					size: values.size,
					linkIssuedAt: sql`now()`,
				},
				setWhere: sql`${storedFile.projectId} = ${values.projectId} and ${storedFile.state} = 'pending'`,
			})
			.returning();

		return claimed;
	}

	async find(fileId: string): Promise<StoredFileRow | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(storedFile)
			.where(eq(storedFile.id, fileId));

		return found;
	}

	async findInProject(
		projectId: string,
		fileId: string,
	): Promise<StoredFileRow | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(storedFile)
			.where(
				and(eq(storedFile.projectId, projectId), eq(storedFile.id, fileId)),
			);

		return found;
	}

	findReady(
		projectId: string,
		fileIds: string[],
		purpose: FilePurpose,
	): Promise<StoredFileRow[]> {
		return this.txHost.tx
			.select()
			.from(storedFile)
			.where(
				and(
					eq(storedFile.projectId, projectId),
					inArray(storedFile.id, fileIds),
					eq(storedFile.purpose, purpose),
					eq(storedFile.state, "ready"),
				),
			);
	}

	async markReady(
		fileId: string,
		measured: { size: number; width: number; height: number },
	): Promise<StoredFileRow | undefined> {
		const [ready] = await this.txHost.tx
			.update(storedFile)
			.set({ ...measured, state: "ready", uploadedAt: sql`now()` })
			.where(and(eq(storedFile.id, fileId), eq(storedFile.state, "pending")))
			.returning();

		return ready;
	}

	async deletePending(fileId: string): Promise<void> {
		await this.txHost.tx
			.delete(storedFile)
			.where(and(eq(storedFile.id, fileId), eq(storedFile.state, "pending")));
	}

	async delete(projectId: string, fileIds: string[]): Promise<string[]> {
		if (fileIds.length === 0) return [];
		const deleted = await this.txHost.tx
			.delete(storedFile)
			.where(
				and(
					eq(storedFile.projectId, projectId),
					inArray(storedFile.id, fileIds),
				),
			)
			.returning({ storageKey: storedFile.storageKey });

		return deleted.map(({ storageKey }) => storageKey);
	}

	stalePending(
		projectId: string,
		limit: number,
	): Promise<Pick<StoredFileRow, "id" | "storageKey">[]> {
		return this.txHost.tx
			.select({ id: storedFile.id, storageKey: storedFile.storageKey })
			.from(storedFile)
			.where(this.isStalePending(projectId))
			.limit(limit);
	}

	async deleteStale(projectId: string, fileIds: string[]): Promise<void> {
		if (fileIds.length === 0) return;
		await this.txHost.tx
			.delete(storedFile)
			.where(
				and(this.isStalePending(projectId), inArray(storedFile.id, fileIds)),
			);
	}

	private isStalePending(projectId: string) {
		return and(
			eq(storedFile.projectId, projectId),
			eq(storedFile.state, "pending"),
			lt(storedFile.linkIssuedAt, STALE_AFTER),
		);
	}
}
