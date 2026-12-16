import { envSchema } from "./env";

const REQUIRED = {
	DATABASE_URL: "postgresql://bluprint:bluprint@localhost:5432/bluprint",
	BETTER_AUTH_SECRET: "a".repeat(32),
};

const PROXY_SECRET = "p".repeat(32);

describe("PROXY_SECRET", () => {
	test("is required in production", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			NODE_ENV: "production",
		});

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.path).toEqual(["PROXY_SECRET"]);
	});

	test("lets production boot once it is set", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			NODE_ENV: "production",
			PROXY_SECRET,
		});

		expect(result.success).toBe(true);
	});

	test.each([["development"], ["test"], [undefined]])(
		"may be absent when NODE_ENV is %s",
		(NODE_ENV) => {
			const result = envSchema.safeParse({ ...REQUIRED, NODE_ENV });

			expect(result.success).toBe(true);
			expect(result.data?.PROXY_SECRET).toBeUndefined();
		},
	);

	test("refuses a secret shorter than 32 characters", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			PROXY_SECRET: "too-short",
		});

		expect(result.success).toBe(false);
	});
});

describe("mail variables", () => {
	test("may all be absent, taking their defaults", () => {
		const result = envSchema.safeParse(REQUIRED);

		expect(result.success).toBe(true);
		expect(result.data).toMatchObject({
			MAIL_TRANSPORT: "mailpit",
			RESEND_API_URL: "https://api.resend.com",
			MAILPIT_URL: "http://localhost:8025",
			MAIL_FROM: "BluPrint <convites@mail.bluprint.app.br>",
		});
		expect(result.data?.RESEND_API_KEY).toBeUndefined();
	});

	test("MAIL_TRANSPORT defaults to resend in production", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			NODE_ENV: "production",
			PROXY_SECRET,
		});

		expect(result.data?.MAIL_TRANSPORT).toBe("resend");
	});

	test.each([["development"], ["test"], [undefined]])(
		"MAIL_TRANSPORT defaults to mailpit when NODE_ENV is %s",
		(NODE_ENV) => {
			const result = envSchema.safeParse({ ...REQUIRED, NODE_ENV });

			expect(result.data?.MAIL_TRANSPORT).toBe("mailpit");
		},
	);

	test("an explicit MAIL_TRANSPORT wins over the default", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			NODE_ENV: "production",
			PROXY_SECRET,
			MAIL_TRANSPORT: "memory",
		});

		expect(result.data?.MAIL_TRANSPORT).toBe("memory");
	});

	test("refuses a MAIL_TRANSPORT it does not know", () => {
		const result = envSchema.safeParse({ ...REQUIRED, MAIL_TRANSPORT: "smtp" });

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.path).toEqual(["MAIL_TRANSPORT"]);
	});

	test("APP_URL falls back to CORS_ORIGIN", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			CORS_ORIGIN: "https://bluprint.app.br",
		});

		expect(result.data?.APP_URL).toBe("https://bluprint.app.br");
	});

	test("APP_URL falls back to CORS_ORIGIN's own default when both are absent", () => {
		const result = envSchema.safeParse(REQUIRED);

		expect(result.data?.APP_URL).toBe("http://localhost:5173");
	});

	test("an explicit APP_URL wins over CORS_ORIGIN", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			CORS_ORIGIN: "https://bluprint.pages.dev",
			APP_URL: "https://bluprint.app.br",
		});

		expect(result.data?.APP_URL).toBe("https://bluprint.app.br");
	});

	test("refuses a MAIL_FROM without a name before the address", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			MAIL_FROM: "convites@mail.bluprint.app.br",
		});

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.path).toEqual(["MAIL_FROM"]);
	});

	test("refuses a MAIL_FROM with a line break inside the name", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			MAIL_FROM:
				"BluPrint\r\nBcc: x@example.com <convites@mail.bluprint.app.br>",
		});

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.path).toEqual(["MAIL_FROM"]);
	});

	test("a blank RESEND_API_KEY reads as absent", () => {
		const result = envSchema.safeParse({ ...REQUIRED, RESEND_API_KEY: "" });

		expect(result.success).toBe(true);
		expect(result.data?.RESEND_API_KEY).toBeUndefined();
	});

	test("refuses a RESEND_API_URL over plain http to another host", () => {
		const result = envSchema.safeParse({
			...REQUIRED,
			RESEND_API_URL: "http://api.resend.com",
		});

		expect(result.success).toBe(false);
		expect(result.error?.issues[0]?.path).toEqual(["RESEND_API_URL"]);
	});

	test.each([
		["http://localhost:4010"],
		["http://127.0.0.1:4010"],
		["http://[::1]:4010"],
	])(
		"accepts a RESEND_API_URL over plain http on this machine (%s)",
		(RESEND_API_URL) => {
			const result = envSchema.safeParse({ ...REQUIRED, RESEND_API_URL });

			expect(result.data?.RESEND_API_URL).toBe(RESEND_API_URL);
		},
	);
});
