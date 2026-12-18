import { Injectable } from "@nestjs/common";

const MAX_WRONG_PASSWORDS = 5;
const WINDOW_MS = 60_000;

@Injectable()
export class PasswordAttempts {
	private readonly attemptsAt = new Map<string, number[]>();

	/** Counts the attempt in the same tick as the check, so parallel requests cannot all pass it. */
	reserve(userId: string): boolean {
		const now = Date.now();
		this.dropExpired(now);
		const recent = this.attemptsAt.get(userId) ?? [];
		if (recent.length >= MAX_WRONG_PASSWORDS) return false;
		this.attemptsAt.set(userId, [...recent, now]);
		return true;
	}

	release(userId: string): void {
		const recent = this.attemptsAt.get(userId) ?? [];
		if (recent.length <= 1) this.attemptsAt.delete(userId);
		else this.attemptsAt.set(userId, recent.slice(0, -1));
	}

	private dropExpired(now: number): void {
		for (const [userId, times] of this.attemptsAt) {
			const recent = times.filter((at) => now - at < WINDOW_MS);
			if (recent.length === 0) this.attemptsAt.delete(userId);
			else this.attemptsAt.set(userId, recent);
		}
	}
}
