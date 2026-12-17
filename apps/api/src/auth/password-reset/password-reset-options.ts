import { createHash } from "node:crypto";
import { Logger } from "@nestjs/common";
import type { BetterAuthOptions } from "better-auth";
import type { MailMessage, MailReceipt } from "../../mail/mail-message";
import { passwordResetEmail } from "./password-reset-email";

const HOUR = 60 * 60;
const IDEMPOTENCY_HASH_LENGTH = 32;
const PASSWORD_RESET_TEMPLATE = "password-reset";
export const RESET_LINK_SECONDS = HOUR;
export const RESET_REQUESTS_PER_HOUR = 3;

type EmailAndPasswordOptions = NonNullable<
	BetterAuthOptions["emailAndPassword"]
>;
type RateLimitRules = NonNullable<
	NonNullable<BetterAuthOptions["rateLimit"]>["customRules"]
>;

export interface PasswordResetDelivery {
	appUrl: string;
	sendMail: (message: MailMessage) => Promise<MailReceipt>;
}

const logger = new Logger("PasswordReset");

function resetLink(appUrl: string, token: string): string {
	return new URL(`/reset-password/${token}`, appUrl).href;
}

function resetIdempotencyKey(link: string): string {
	const digest = createHash("sha256").update(link).digest("hex");
	return `${PASSWORD_RESET_TEMPLATE}/${digest.slice(0, IDEMPOTENCY_HASH_LENGTH)}`;
}

function mailResetLink(
	{ appUrl, sendMail }: PasswordResetDelivery,
	email: string,
	token: string,
): void {
	const link = resetLink(appUrl, token);
	const idempotencyKey = resetIdempotencyKey(link);
	void sendMail({
		to: email,
		...passwordResetEmail({ email, link, appUrl }),
		idempotencyKey,
		template: PASSWORD_RESET_TEMPLATE,
	}).catch(() =>
		logger.warn(
			`Reset link not delivered; the request still answered 200: idempotencyKey=${idempotencyKey}`,
		),
	);
}

export function passwordResetOptions(delivery: PasswordResetDelivery): {
	emailAndPassword: Pick<
		EmailAndPasswordOptions,
		| "sendResetPassword"
		| "resetPasswordTokenExpiresIn"
		| "revokeSessionsOnPasswordReset"
	>;
	verification: BetterAuthOptions["verification"];
	rateLimitRules: RateLimitRules;
} {
	return {
		emailAndPassword: {
			// Better Auth awaits this before answering; awaiting the send too would make a known email answer slower than an unknown one
			sendResetPassword: ({ user, token }) => {
				mailResetLink(delivery, user.email, token);
				return Promise.resolve();
			},
			resetPasswordTokenExpiresIn: RESET_LINK_SECONDS,
			revokeSessionsOnPasswordReset: true,
		},
		verification: {
			storeIdentifier: {
				default: "plain",
				overrides: { "reset-password": "hashed" },
			},
		},
		rateLimitRules: {
			"/request-password-reset": {
				window: HOUR,
				max: RESET_REQUESTS_PER_HOUR,
			},
		},
	};
}
