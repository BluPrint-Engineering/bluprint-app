import { z } from "zod";
import { parseNamedMailbox } from "../mail/mailbox";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isHttpsOrLoopback(value: string): boolean {
	try {
		const url = new URL(value);
		return (
			url.protocol === "https:" ||
			(url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname))
		);
	} catch {
		return false;
	}
}

export const envSchema = z
	.object({
		NODE_ENV: z.string().optional(),
		PORT: z.coerce.number().int().positive().default(3000),
		CORS_ORIGIN: z.url().default("http://localhost:5173"),
		DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
		BETTER_AUTH_SECRET: z
			.string()
			.min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
		BETTER_AUTH_URL: z.url().default("http://localhost:3000"),
		// stringbool, not coerce.boolean: coercion turns "false" into true and opens self-signup in production
		ALLOW_SELF_SIGNUP: z.stringbool().default(false),
		PASSWORD_BREACH_CHECK: z.stringbool().default(true),
		AUTH_RATE_LIMIT: z.stringbool().default(true),
		// no default: apiDocsEnabled derives one from NODE_ENV (ADR 0046)
		API_DOCS_ENABLED: z.stringbool().optional(),
		S3_ENDPOINT: z.url().optional(),
		S3_PUBLIC_ENDPOINT: z.url().optional(),
		S3_BUCKET: z.string().min(3).optional(),
		S3_ACCESS_KEY_ID: z.string().min(1).optional(),
		S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
		PROXY_SECRET: z
			.string()
			.min(32, "PROXY_SECRET must be at least 32 characters")
			.optional(),
		MAIL_TRANSPORT: z.enum(["resend", "mailpit", "memory"]).optional(),
		RESEND_API_KEY: z
			.string()
			.optional()
			.transform((key) => key || undefined),
		RESEND_API_URL: z
			.url()
			.refine(
				isHttpsOrLoopback,
				"RESEND_API_URL must use https, or http on localhost",
			)
			.default("https://api.resend.com"),
		MAILPIT_URL: z.url().default("http://localhost:8025"),
		MAIL_FROM: z
			.string()
			.refine(
				(value) => parseNamedMailbox(value) !== undefined,
				"MAIL_FROM must look like Name <address>",
			)
			.default("BluPrint <convites@mail.bluprint.app.br>"),
		APP_URL: z.url().optional(),
	})
	.refine((env) => env.NODE_ENV !== "production" || env.PROXY_SECRET, {
		message: "PROXY_SECRET is required when NODE_ENV=production",
		path: ["PROXY_SECRET"],
	})
	.transform(({ MAIL_TRANSPORT, APP_URL, ...env }) => ({
		...env,
		MAIL_TRANSPORT:
			MAIL_TRANSPORT ?? (env.NODE_ENV === "production" ? "resend" : "mailpit"),
		APP_URL: APP_URL ?? env.CORS_ORIGIN,
	}));

export type Env = z.infer<typeof envSchema>;
