import type { Profile, UpdateProfile } from "@bluprint/shared";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { isAPIError } from "better-auth/api";
import type { createAuth } from "../auth/auth";

type Auth = ReturnType<typeof createAuth>;

export interface UpdatedProfile {
	profile: Profile;
	cookies: string[];
}

@Injectable()
export class ProfileService {
	constructor(private readonly auth: AuthService<Auth>) {}

	async updateName(
		{ name }: UpdateProfile,
		image: string | null | undefined,
		headers: Headers,
	): Promise<UpdatedProfile> {
		try {
			const { headers: responseHeaders } =
				await this.auth.instance.api.updateUser({
					body: { name },
					headers,
					// the cached session is not read, or an ended session would renew its own cookie (ADR 0077)
					query: { disableCookieCache: true },
					returnHeaders: true,
				});
			return {
				profile: { name, image: image ?? null },
				cookies: responseHeaders.getSetCookie(),
			};
		} catch (error) {
			if (isAPIError(error) && error.statusCode === 401) {
				throw new UnauthorizedException();
			}
			throw error;
		}
	}
}
