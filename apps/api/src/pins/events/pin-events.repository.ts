import type { PinEvent, PinEventType } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import { user } from "../../auth/auth.entity";
import { DatabaseAdapter } from "../../db/database.module";
import { pinEvent } from "./pin-event.entity";

type AutomaticLine = Exclude<PinEventType, "comment">;

@Injectable()
export class PinEventsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async insertComment(input: {
		projectId: string;
		pinId: string;
		authorId: string;
		occurredAt: Date;
		text: string;
	}): Promise<PinEvent> {
		const [created] = await this.txHost.tx
			.insert(pinEvent)
			.values({ ...input, type: "comment" })
			.returning({ id: pinEvent.id });
		const row = created
			? await this.read(input.projectId, input.pinId, created.id)
			: undefined;
		if (!row) throw new Error("pin_event insert returned no row");
		return row;
	}

	async insertLines(
		projectId: string,
		pinId: string,
		types: readonly AutomaticLine[],
		authorId: string,
		occurredAt: Date,
	): Promise<void> {
		for (const type of types) {
			await this.txHost.tx.insert(pinEvent).values({
				projectId,
				pinId,
				type,
				authorId,
				occurredAt,
			});
		}
	}

	async list(projectId: string, pinId: string): Promise<PinEvent[]> {
		const rows = await this.select()
			.where(and(eq(pinEvent.projectId, projectId), eq(pinEvent.pinId, pinId)))
			.orderBy(asc(pinEvent.occurredAt), asc(pinEvent.id));
		return rows.map(toEvent);
	}

	async read(
		projectId: string,
		pinId: string,
		id: string,
	): Promise<PinEvent | undefined> {
		const [row] = await this.select().where(
			and(
				eq(pinEvent.projectId, projectId),
				eq(pinEvent.pinId, pinId),
				eq(pinEvent.id, id),
			),
		);
		return row ? toEvent(row) : undefined;
	}

	private select() {
		return this.txHost.tx
			.select({
				id: pinEvent.id,
				type: pinEvent.type,
				authorId: pinEvent.authorId,
				authorName: user.name,
				authorImage: user.image,
				occurredAt: pinEvent.occurredAt,
				text: pinEvent.text,
			})
			.from(pinEvent)
			.leftJoin(user, eq(user.id, pinEvent.authorId));
	}
}

function toEvent({
	occurredAt,
	...row
}: {
	id: string;
	type: PinEventType;
	authorId: string | null;
	authorName: string | null;
	authorImage: string | null;
	occurredAt: Date;
	text: string | null;
}): PinEvent {
	return { ...row, occurredAt: occurredAt.toISOString() };
}
