import { INVALID_PASSWORD, ONLY_ADMIN } from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import {
	ForbiddenException,
	Injectable,
	Logger,
	UnauthorizedException,
} from "@nestjs/common";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { isAPIError } from "better-auth/api";
import type { createAuth } from "../auth/auth";
import { ProblemException } from "../common/problems/problem.exception";
import { MembersRepository } from "../members/members.repository";
import { ProfilePhotoService } from "../profile/photo/profile-photo.service";
import { ProfileRepository } from "../profile/profile.repository";
import { AccountDeletionRepository } from "./account-deletion.repository";
import { PasswordAttempts } from "./password-attempts";

type Auth = ReturnType<typeof createAuth>;

@Injectable()
export class AccountDeletionService {
	private readonly logger = new Logger(AccountDeletionService.name);

	constructor(
		private readonly auth: AuthService<Auth>,
		private readonly members: MembersRepository,
		private readonly accounts: AccountDeletionRepository,
		private readonly attempts: PasswordAttempts,
		private readonly photos: ProfilePhotoService,
		private readonly profiles: ProfileRepository,
	) {}

	async delete(
		userId: string,
		password: string,
		headers: Headers,
	): Promise<string[]> {
		const isPlatformAdmin = await this.accounts.isPlatformAdmin(userId);
		if (isPlatformAdmin === undefined) throw new UnauthorizedException();
		if (isPlatformAdmin) throw new ForbiddenException();
		if (!this.attempts.reserve(userId)) {
			throw new ProblemException({
				status: 429,
				code: "TOO_MANY_REQUESTS",
				detail: "Too many wrong passwords. Try again in a minute.",
			});
		}
		await this.checkPassword(userId, password, headers);
		this.attempts.release(userId);
		await this.remove(userId);
		this.logger.log(`Account ${userId} deleted by its owner`);

		// the session row is gone with the account; signing out only supplies the cookies Better Auth would clear
		const { headers: cleared } = await this.auth.instance.api.signOut({
			headers,
			returnHeaders: true,
		});
		return cleared.getSetCookie();
	}

	@Transactional()
	private async remove(userId: string): Promise<void> {
		const membership = await this.members.findByUser(userId);
		if (membership?.role === "admin") {
			const admins = await this.members.lockAdmins(membership.organizationId);
			if (admins.length === 1 && admins[0] === userId) {
				throw new ProblemException({
					status: 409,
					code: ONLY_ADMIN,
					detail:
						"The only admin of the organization cannot delete the account; make someone else admin first.",
				});
			}
		}

		// a storage failure here rolls the deletion back, so no photo outlives its account
		await this.photos.removeAllOf(userId, await this.profiles.imageOf(userId));
		await this.accounts.deleteVerifications(userId);
		await this.accounts.deleteUser(userId);
	}

	private async checkPassword(
		userId: string,
		password: string,
		headers: Headers,
	): Promise<void> {
		try {
			await this.auth.instance.api.verifyPassword({
				body: { password },
				headers,
			});
		} catch (error) {
			if (isAPIError(error) && error.status === "UNAUTHORIZED") {
				this.attempts.release(userId);
				throw new UnauthorizedException();
			}
			if (isAPIError(error) && error.body?.code === INVALID_PASSWORD) {
				throw new ProblemException({
					status: 400,
					code: INVALID_PASSWORD,
					detail: "The password is wrong.",
				});
			}
			this.attempts.release(userId);
			throw error;
		}
	}
}
