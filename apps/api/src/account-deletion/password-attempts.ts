import { Injectable } from "@nestjs/common";

export const MAX_WRONG_PASSWORDS = 5;
export const WRONG_PASSWORD_WINDOW_MS = 60_000;

/** In memory like Better Auth's own limiter: it resets when the API restarts and is not shared between instances. */
@Injectable()
export class PasswordAttempts {
	private readonly wrongAt = new Map<string, number[]>();

	isBlocked(userId: string, now = Date.now()): boolean {
		return this.recent(userId, now).length >= MAX_WRONG_PASSWORDS;
	}

	recordWrong(userId: string, now = Date.now()): void {
		this.sweep(now);
		this.wrongAt.set(userId, [...this.recent(userId, now), now]);
	}

	private recent(userId: string, now: number): number[] {
		return (this.wrongAt.get(userId) ?? []).filter(
			(at) => now - at < WRONG_PASSWORD_WINDOW_MS,
		);
	}

	// without it an account that never retries would stay in the map until the process restarts
	private sweep(now: number): void {
		for (const userId of this.wrongAt.keys()) {
			const recent = this.recent(userId, now);
			if (recent.length === 0) this.wrongAt.delete(userId);
		}
	}
}
