import { inviteMessage } from "../../../test/fixtures/mail-fixtures";
import { StandInServer, startStandInServer } from "../../../test/mail-support";
import { MailpitMailTransport } from "./mailpit-mail-transport";

const MAILPIT_MESSAGE_ID = "iAfZVVe2UQfNSG5BAjgYwa";

describe("MailpitMailTransport against a local server standing in for Mailpit", () => {
	let mailpit: StandInServer;

	beforeEach(async () => {
		mailpit = await startStandInServer();
	});

	afterEach(async () => {
		await mailpit.close();
	});

	function transport() {
		return new MailpitMailTransport({
			MAILPIT_URL: mailpit.url,
			MAIL_FROM: "BluPrint <convites@mail.bluprint.app.br>",
		});
	}

	test("posts the message to /api/v1/send with the key in the X-Idempotency-Key header, and returns Mailpit's ID", async () => {
		mailpit.replyWith({ status: 200, body: { ID: MAILPIT_MESSAGE_ID } });
		const message = inviteMessage();

		const receipt = await transport().send(message);

		expect(receipt).toEqual({ messageId: MAILPIT_MESSAGE_ID });
		expect(mailpit.requests).toHaveLength(1);
		expect(mailpit.requests[0]?.method).toBe("POST");
		expect(mailpit.requests[0]?.path).toBe("/api/v1/send");
		expect(mailpit.requests[0]?.body).toEqual({
			From: { Email: "convites@mail.bluprint.app.br", Name: "BluPrint" },
			To: [{ Email: message.to }],
			Subject: message.subject,
			HTML: message.html,
			Text: message.text,
			Headers: { "X-Idempotency-Key": message.idempotencyKey },
		});
	});

	test("a success whose ID is not a plain token fails with unavailable", async () => {
		const message = inviteMessage();
		mailpit.replyWith({ status: 200, body: { ID: message.to } });

		await expect(transport().send(message)).rejects.toMatchObject({
			reason: "unavailable",
		});
	});
});
