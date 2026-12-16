import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../../lib/env";
import { ObjectStorage } from "./object-storage";

@Module({
	providers: [
		{
			provide: ObjectStorage,
			inject: [ConfigService],
			useFactory: (config: ConfigService<Env, true>) =>
				new ObjectStorage({
					NODE_ENV: config.get("NODE_ENV", { infer: true }),
					S3_ENDPOINT: config.get("S3_ENDPOINT", { infer: true }),
					S3_PUBLIC_ENDPOINT: config.get("S3_PUBLIC_ENDPOINT", { infer: true }),
					S3_BUCKET: config.get("S3_BUCKET", { infer: true }),
					S3_ACCESS_KEY_ID: config.get("S3_ACCESS_KEY_ID", { infer: true }),
					S3_SECRET_ACCESS_KEY: config.get("S3_SECRET_ACCESS_KEY", {
						infer: true,
					}),
				}),
		},
	],
	exports: [ObjectStorage],
})
export class StorageModule {}
