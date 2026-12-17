import type { Profile, UpdateProfile } from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { AuthService } from "@thallesp/nestjs-better-auth";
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
		const { headers: responseHeaders } =
			await this.auth.instance.api.updateUser({
				body: { name },
				headers,
				returnHeaders: true,
			});
		return {
			profile: { name, image: image ?? null },
			cookies: responseHeaders.getSetCookie(),
		};
	}
}
