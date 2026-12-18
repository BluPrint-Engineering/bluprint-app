import type { Profile, UpdateProfile } from "@bluprint/shared";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { isAPIError } from "better-auth/api";
import type { createAuth } from "../auth/auth";
import { ProfilePhotoService } from "./photo/profile-photo.service";
import { ProfileRepository } from "./profile.repository";

type Auth = ReturnType<typeof createAuth>;

export interface UpdatedProfile {
	profile: Profile;
	cookies: string[];
}

@Injectable()
export class ProfileService {
	constructor(
		private readonly auth: AuthService<Auth>,
		private readonly profiles: ProfileRepository,
		private readonly photos: ProfilePhotoService,
	) {}

	async update(
		userId: string,
		{ name, photo }: UpdateProfile,
		headers: Headers,
	): Promise<UpdatedProfile> {
		const previous = await this.profiles.imageOf(userId);
		const image = await this.nextImage(userId, photo, previous);
		try {
			const { headers: responseHeaders } =
				await this.auth.instance.api.updateUser({
					body: photo ? { name, image } : { name },
					headers,
					// the cached session is not read, or an ended session would renew its own cookie (ADR 0077)
					query: { disableCookieCache: true },
					returnHeaders: true,
				});
			if (photo) await this.photos.cleanAfterSave(userId, previous);
			return {
				profile: { name, image },
				cookies: responseHeaders.getSetCookie(),
			};
		} catch (error) {
			if (photo === "uploaded" && image) await this.photos.discard(image);
			if (isAPIError(error) && error.statusCode === 401) {
				throw new UnauthorizedException();
			}
			throw error;
		}
	}

	private async nextImage(
		userId: string,
		photo: UpdateProfile["photo"],
		previous: string | null,
	): Promise<string | null> {
		if (photo === "uploaded") return this.photos.accept(userId);
		return photo === "removed" ? null : previous;
	}
}
