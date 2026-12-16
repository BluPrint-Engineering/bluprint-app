import { inviteMessage } from "../../../test/fixtures/mail-fixtures";
import { StandInServer, startStandInServer } from "../../../test/mail-support";
import { MailSendError } from "../mail-message";
import { ResendEnv, ResendMailTransport } from "./resend-mail-transport";

const API_KEY = "re_8yQ2kLmN_4fTgHw7XcVbP3sDzR9aJeU1";
const MAIL_FROM = "BluPrint <convites@mail.bluprint.app.br>";
const RESEND_EMAIL_ID = "49a3999c-0ce1-4ea6-ab68-afcd6dc2e794";

describe("ResendMailTransport against a local server standing in for Resend", () => {
	let resend: StandInServer;

	beforeEach(async () => {
		resend = await startStandInServer();
	});

	afterEach(async () => {
		await resend.close();
	});

	function transport(env: Partial<ResendEnv> = {}) {
		return new ResendMailTransport({
			RESEND_API_KEY: API_KEY,
			RESEND_API_URL: resend.url,
			MAIL_FROM,
			...env,
		});
	}

	test("posts the message to /emails with the bearer key, a user agent and the idempotency key, and returns Resend's id", async () => {
		resend.replyWith({ status: 200, body: { id: RESEND_EMAIL_ID } });
		const message = inviteMessage();

		const receipt = await transport().send(message);

		expect(receipt).toEqual({ messageId: RESEND_EMAIL_ID });
		expect(resend.requests).toHaveLength(1);
		const [request] = resend.requests;
		expect(request?.method).toBe("POST");
		expect(request?.path).toBe("/emails");
		expect(request?.headers.authorization).toBe(`Bearer ${API_KEY}`);
		expect(request?.headers["user-agent"]).toBe("bluprint-api");
		expect(request?.headers["idempotency-key"]).toBe(message.idempotencyKey);
		expect(request?.body).toEqual({
			from: MAIL_FROM,
			to: message.to,
			subject: message.subject,
			html: message.html,
			text: message.text,
		});
	});

	test.each([
		[422, "validation_error", "rejected"],
		[409, "invalid_idempotent_request", "rejected"],
		[409, "concurrent_idempotent_requests", "unavailable"],
		[400, "concurrent_idempotent_requests", "rejected"],
		[429, "rate_limit_exceeded", "unavailable"],
		[500, "application_error", "unavailable"],
	])(
		"an answer %i %s fails with %s after a single request",
		async (status, name, reason) => {
			resend.replyWith({
				status,
				body: { statusCode: status, name, message: "Resend's explanation" },
			});

			const failure = transport().send(inviteMessage());

			await expect(failure).rejects.toBeInstanceOf(MailSendError);
			await expect(failure).rejects.toMatchObject({ reason });
			expect(resend.requests).toHaveLength(1);
		},
	);

	test("a redirect is not followed and fails with unavailable", async () => {
		resend.replyWith({
			status: 307,
			body: {},
			headers: { Location: `${resend.url}/emails-elsewhere` },
		});

		await expect(transport().send(inviteMessage())).rejects.toMatchObject({
			reason: "unavailable",
		});
		expect(resend.requests).toHaveLength(1);
	});

	test("a dropped connection fails with unavailable", async () => {
		resend.replyWith("drop-connection");

		await expect(transport().send(inviteMessage())).rejects.toMatchObject({
			reason: "unavailable",
		});
		expect(resend.requests).toHaveLength(1);
	});

	test("an answer slower than 10 seconds fails with unavailable after one request", async () => {
		resend.replyWith({
			status: 200,
			body: { id: RESEND_EMAIL_ID },
			delayMs: 12_000,
		});
		const startedAt = Date.now();

		await expect(transport().send(inviteMessage())).rejects.toMatchObject({
			reason: "unavailable",
		});

		expect(Date.now() - startedAt).toBeGreaterThanOrEqual(9_900);
		expect(Date.now() - startedAt).toBeLessThan(12_000);
		expect(resend.requests).toHaveLength(1);
	}, 20_000);

	test("a success whose id is not a plain token fails with unavailable", async () => {
		const message = inviteMessage();
		resend.replyWith({ status: 200, body: { id: message.to } });

		await expect(transport().send(message)).rejects.toMatchObject({
			reason: "unavailable",
		});
	});

	test.each([[undefined], [""]])(
		"without a key (%p) it fails with not_configured and sends nothing",
		async (apiKey) => {
			await expect(
				transport({ RESEND_API_KEY: apiKey }).send(inviteMessage()),
			).rejects.toMatchObject({ reason: "not_configured" });
			expect(resend.requests).toHaveLength(0);
		},
	);
});
