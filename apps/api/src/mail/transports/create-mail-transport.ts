import type { Env } from "../../lib/env";
import { MailTransport } from "../mail-message";
import { MailpitMailTransport } from "./mailpit-mail-transport";
import { MemoryMailTransport } from "./memory-mail-transport";
import { ResendMailTransport } from "./resend-mail-transport";

export type MailEnv = Pick<
	Env,
	| "MAIL_TRANSPORT"
	| "RESEND_API_KEY"
	| "RESEND_API_URL"
	| "MAILPIT_URL"
	| "MAIL_FROM"
>;

export function createMailTransport(
	env: MailEnv,
	memory: MemoryMailTransport,
): MailTransport {
	switch (env.MAIL_TRANSPORT) {
		case "resend":
			return new ResendMailTransport(env);
		case "mailpit":
			return new MailpitMailTransport(env);
		case "memory":
			return memory;
	}
}
