import { TUTORIAL_CHAPTERS, type TutorialChapter } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { tutorialSeen } from "./tutorial-seen.entity";

@Injectable()
export class TutorialRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async seen(userId: string): Promise<TutorialChapter[]> {
		const rows = await this.txHost.tx
			.select({ chapter: tutorialSeen.chapter })
			.from(tutorialSeen)
			.where(eq(tutorialSeen.userId, userId));
		const saved = new Set(rows.map((row) => row.chapter));
		return TUTORIAL_CHAPTERS.filter((chapter) => saved.has(chapter));
	}

	async mark(userId: string, chapters: readonly TutorialChapter[]) {
		await this.txHost.tx
			.insert(tutorialSeen)
			.values(chapters.map((chapter) => ({ userId, chapter })))
			.onConflictDoNothing();
	}
}
