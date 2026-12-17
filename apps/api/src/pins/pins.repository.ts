import type { PinListQuery } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, sql } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { pinNumber } from "./pin-number.entity";
import { pinPhoto } from "./pin-photo.entity";
import { pin } from "./pin.entity";

export type PinRow = typeof pin.$inferSelect;
type NewPinRow = typeof pin.$inferInsert;
type NewPhotoRow = typeof pinPhoto.$inferInsert;

@Injectable()
export class PinsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async ownerOf(id: string): Promise<string | undefined> {
		const [found] = await this.txHost.tx
			.select({ projectId: pin.projectId })
			.from(pin)
			.where(eq(pin.id, id));
		return found?.projectId;
	}

	async find(projectId: string, id: string): Promise<PinRow | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(pin)
			.where(and(eq(pin.id, id), eq(pin.projectId, projectId)));
		return found;
	}

	list(projectId: string, planId: string, { status }: PinListQuery) {
		const db = this.txHost.tx;
		return db
			.select({
				id: pin.id,
				projectId: pin.projectId,
				planId: pin.planId,
				locationId: pin.locationId,
				number: pin.number,
				disciplineId: pin.disciplineId,
				roomId: pin.roomId,
				contractorId: pin.contractorId,
				title: pin.title,
				x: pin.x,
				y: pin.y,
				status: pin.status,
				photoCount: db.$count(pinPhoto, eq(pinPhoto.pinId, pin.id)),
			})
			.from(pin)
			.where(
				and(
					eq(pin.projectId, projectId),
					eq(pin.planId, planId),
					status === "pending" ? eq(pin.status, "pending") : undefined,
				),
			)
			.orderBy(asc(pin.number));
	}

	photosOf(projectId: string, id: string) {
		return this.txHost.tx
			.select({
				id: pinPhoto.id,
				fileId: pinPhoto.fileId,
				thumbnailId: pinPhoto.thumbnailId,
				position: pinPhoto.position,
			})
			.from(pinPhoto)
			.where(and(eq(pinPhoto.pinId, id), eq(pinPhoto.projectId, projectId)))
			.orderBy(asc(pinPhoto.position));
	}

	async writeTime(): Promise<Date> {
		const { rows } = await this.txHost.tx.execute<{ at: Date }>(
			sql`select clock_timestamp() as at`,
		);
		return new Date(rows[0]!.at);
	}

	async nextNumber(projectId: string, locationId: string): Promise<number> {
		const [next] = await this.txHost.tx
			.insert(pinNumber)
			.values({ projectId, locationId, lastNumber: 1 })
			.onConflictDoUpdate({
				target: [pinNumber.projectId, pinNumber.locationId],
				set: { lastNumber: sql`${pinNumber.lastNumber} + 1` },
			})
			.returning({ number: pinNumber.lastNumber });
		return next!.number;
	}

	async coordinateScale(
		x: number,
		y: number,
	): Promise<{ x: number; y: number }> {
		const { rows } = await this.txHost.tx.execute<{ x: string; y: string }>(
			sql`select ${x}::numeric(8, 6) as x, ${y}::numeric(8, 6) as y`,
		);
		return { x: Number(rows[0]!.x), y: Number(rows[0]!.y) };
	}

	async place(
		projectId: string,
		id: string,
		place: { planId: string; x: number; y: number; updatedAt: Date },
	): Promise<PinRow | undefined> {
		const [saved] = await this.txHost.tx
			.update(pin)
			.set(place)
			.where(and(eq(pin.id, id), eq(pin.projectId, projectId)))
			.returning();
		return saved;
	}

	async insert(row: NewPinRow): Promise<PinRow | undefined> {
		const [saved] = await this.txHost.tx
			.insert(pin)
			.values(row)
			.onConflictDoNothing({ target: pin.id })
			.returning();
		return saved;
	}

	async insertPhotos(rows: NewPhotoRow[]): Promise<boolean> {
		const saved = await this.txHost.tx
			.insert(pinPhoto)
			.values(rows)
			.onConflictDoNothing({ target: pinPhoto.id })
			.returning({ id: pinPhoto.id });
		return saved.length === rows.length;
	}
}
