import { createMailTransport, MailEnv } from "./create-mail-transport";
import { MailpitMailTransport } from "./mailpit-mail-transport";
import { MemoryMailTransport } from "./memory-mail-transport";
import { ResendMailTransport } from "./resend-mail-transport";

const ENV: Omit<MailEnv, "MAIL_TRANSPORT"> = {
	RESEND_API_KEY: undefined,
	RESEND_API_URL: "https://api.resend.com",
	MAILPIT_URL: "http://localhost:8025",
	MAIL_FROM: "BluPrint <convites@mail.bluprint.app.br>",
};

describe("createMailTransport", () => {
	test("resend picks the Resend transport", () => {
		const transport = createMailTransport(
			{ ...ENV, MAIL_TRANSPORT: "resend" },
			new MemoryMailTransport(),
		);

		expect(transport).toBeInstanceOf(ResendMailTransport);
	});

	test("mailpit picks the Mailpit transport", () => {
		const transport = createMailTransport(
			{ ...ENV, MAIL_TRANSPORT: "mailpit" },
			new MemoryMailTransport(),
		);

		expect(transport).toBeInstanceOf(MailpitMailTransport);
	});

	test("memory picks the memory transport it is given", () => {
		const memory = new MemoryMailTransport();

		const transport = createMailTransport(
			{ ...ENV, MAIL_TRANSPORT: "memory" },
			memory,
		);

		expect(transport).toBe(memory);
	});
});
