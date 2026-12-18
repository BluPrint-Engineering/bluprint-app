import { Module } from "@nestjs/common";
import { StorageModule } from "../files/storage/storage.module";
import { ProfilePhotoController } from "./photo/profile-photo.controller";
import { ProfilePhotoService } from "./photo/profile-photo.service";
import { ProfileController } from "./profile.controller";
import { ProfileRepository } from "./profile.repository";
import { ProfileService } from "./profile.service";

@Module({
	imports: [StorageModule],
	controllers: [ProfileController, ProfilePhotoController],
	providers: [ProfileService, ProfileRepository, ProfilePhotoService],
	exports: [ProfilePhotoService, ProfileRepository],
})
export class ProfileModule {}
