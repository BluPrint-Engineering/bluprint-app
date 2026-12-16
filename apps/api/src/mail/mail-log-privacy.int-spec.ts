import { Logger } from "@nestjs/common";
import { inviteMessage } from "../../test/fixtures/mail-fixtures";
import { StandInServer, startStandInServer } from "../../test/mail-support";
import { MailService } from "./mail.service";
import { ResendMailTransport } from "./transports/resend-mail-transport";

describe("MailService logs over a local server standing in for Resend", () => {
	let resend: StandInServer;
	let mail: MailService;
	let logged: jest.SpiedFunction<Logger["log"]>;
	let warned: jest.SpiedFunction<Logger["warn"]>;

	function loggedLines(): string {
		return [...logged.mock.calls, ...warned.mock.calls]
			.map(([line]) => String(line))
			.join("\n");
	}

	beforeEach(async () => {
		logged = jest
			.spyOn(Logger.prototype, "log")
			.mockImplementation(() => undefined);
		warned = jest
			.spyOn(Logger.prototype, "warn")
			.mockImplementation(() => undefined);
		resend = await startStandInServer();
		mail = new MailService(
			new ResendMailTransport({
				RESEND_API_KEY: "re_8yQ2kLmN_4fTgHw7XcVbP3sDzR9aJeU1",
				RESEND_API_URL: resend.url,
				MAIL_FROM: "BluPrint <convites@mail.bluprint.app.br>",
			}),
		);
	});

	afterEach(async () => {
		jest.restoreAllMocks();
		await resend.close();
	});

	test("an error answer that echoes the recipient leaves the recipient out of the log", async () => {
		const message = inviteMessage();
		resend.replyWith({
			status: 422,
			body: {
				statusCode: 422,
				name: `invalid_to ${message.to}`,
				message: `${message.to} is not allowed`,
			},
		});

		await expect(mail.send(message)).rejects.toMatchObject({
			reason: "rejected",
		});

		expect(loggedLines()).toContain("reason=rejected");
		expect(loggedLines()).not.toContain(message.to);
	});

	test("a success whose id is the recipient fails as unavailable and leaves the recipient out of the log", async () => {
		const message = inviteMessage();
		resend.replyWith({ status: 200, body: { id: message.to } });

		await expect(mail.send(message)).rejects.toMatchObject({
			reason: "unavailable",
		});

		expect(loggedLines()).toContain("reason=unavailable");
		expect(loggedLines()).not.toContain(message.to);
	});
});
