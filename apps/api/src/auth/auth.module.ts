import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthModule as BetterAuthModule } from "@thallesp/nestjs-better-auth";
import { DATABASE, Database } from "../db/database.module";
import { Env } from "../lib/env";
import { MailModule } from "../mail/mail.module";
import { MailService } from "../mail/mail.service";
import { CLIENT_IP_HEADER } from "../proxy-gate/proxy-gate";
import { createAuth } from "./auth";
import { SignupProvisioning } from "./signup/signup-provisioning";
import { SignupProvisioningModule } from "./signup/signup-provisioning.module";

/** Also registers a global AuthGuard and re-adds the body parsers nestApplicationOptions turns off. */
@Module({
	imports: [
		BetterAuthModule.forRootAsync({
			imports: [SignupProvisioningModule, MailModule],
			inject: [DATABASE, ConfigService, SignupProvisioning, MailService],
			useFactory: (
				db: Database,
				config: ConfigService<Env, true>,
				provisioning: SignupProvisioning,
				mail: MailService,
			) => ({
				auth: createAuth(db, {
					secret: config.get("BETTER_AUTH_SECRET", { infer: true }),
					baseURL: config.get("BETTER_AUTH_URL", { infer: true }),
					trustedOrigins: [config.get("CORS_ORIGIN", { infer: true })],
					allowSelfSignup: config.get("ALLOW_SELF_SIGNUP", { infer: true }),
					checkBreachedPasswords: config.get("PASSWORD_BREACH_CHECK", {
						infer: true,
					}),
					rateLimitEnabled: config.get("AUTH_RATE_LIMIT", { infer: true }),
					clientIpHeader: config.get("PROXY_SECRET", { infer: true })
						? CLIENT_IP_HEADER
						: undefined,
					onUserCreated: (user) => provisioning.provisionOrDiscard(user),
					passwordReset: {
						appUrl: config.get("APP_URL", { infer: true }),
						sendMail: (message) => mail.send(message),
					},
				}),
				// without this, the module re-calls enableCors during init and overrides configureApp's CORS
				disableTrustedOriginsCors: true,
				// 5,000 locations in one structure request run past the 100kb default
				bodyParser: { json: { limit: "2mb" } },
			}),
		}),
	],
	exports: [BetterAuthModule],
})
export class AuthModule {}
