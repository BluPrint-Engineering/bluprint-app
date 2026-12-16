import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../lib/env";
import { MailTransport } from "./mail-message";
import { MailService } from "./mail.service";
import { createMailTransport } from "./transports/create-mail-transport";
import { MemoryMailTransport } from "./transports/memory-mail-transport";

@Module({
	providers: [
		MemoryMailTransport,
		{
			provide: MailTransport,
			inject: [ConfigService, MemoryMailTransport],
			useFactory: (
				config: ConfigService<Env, true>,
				memory: MemoryMailTransport,
			) =>
				createMailTransport(
					{
						MAIL_TRANSPORT: config.get("MAIL_TRANSPORT", { infer: true }),
						RESEND_API_KEY: config.get("RESEND_API_KEY", { infer: true }),
						RESEND_API_URL: config.get("RESEND_API_URL", { infer: true }),
						MAILPIT_URL: config.get("MAILPIT_URL", { infer: true }),
						MAIL_FROM: config.get("MAIL_FROM", { infer: true }),
					},
					memory,
				),
		},
		MailService,
	],
	exports: [MailService],
})
export class MailModule {}
