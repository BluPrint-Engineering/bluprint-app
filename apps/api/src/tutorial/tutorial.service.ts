import type { TutorialChapter, TutorialSeen } from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { TutorialRepository } from "./tutorial.repository";

@Injectable()
export class TutorialService {
	constructor(private readonly repository: TutorialRepository) {}

	async seen(userId: string): Promise<TutorialSeen> {
		return { seen: await this.repository.seen(userId) };
	}

	async mark(
		userId: string,
		chapters: readonly TutorialChapter[],
	): Promise<TutorialSeen> {
		await this.repository.mark(userId, chapters);
		return this.seen(userId);
	}
}
