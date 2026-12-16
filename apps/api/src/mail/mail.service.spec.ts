import { Logger } from "@nestjs/common";
import { INVITE_LINK, inviteMessage } from "../../test/fixtures/mail-fixtures";
import { MailMessage, MailSendError, MailTransport } from "./mail-message";
import { MailService } from "./mail.service";
import { MemoryMailTransport } from "./transports/memory-mail-transport";

describe("MailService", () => {
	let memory: MemoryMailTransport;
	let mail: MailService;
	let logged: jest.SpiedFunction<Logger["log"]>;
	let warned: jest.SpiedFunction<Logger["warn"]>;

	function loggedLines(): string[] {
		return [...logged.mock.calls, ...warned.mock.calls].map(([line]) =>
			String(line),
		);
	}

	beforeEach(() => {
		logged = jest
			.spyOn(Logger.prototype, "log")
			.mockImplementation(() => undefined);
		warned = jest
			.spyOn(Logger.prototype, "warn")
			.mockImplementation(() => undefined);
		memory = new MemoryMailTransport();
		mail = new MailService(memory);
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	test("hands the transport the message as it came and returns its messageId", async () => {
		const message = inviteMessage();

		const receipt = await mail.send(message);

		expect(receipt.messageId).toMatch(/^memory-/);
		expect(memory.sent).toEqual([message]);
	});

	test("logs the template, the messageId and the key, never the recipient, the body or the link", async () => {
		const message = inviteMessage();

		const { messageId } = await mail.send(message);

		const log = loggedLines().join("\n");
		expect(log).toContain("template=invitation");
		expect(log).toContain(`messageId=${messageId}`);
		expect(log).toContain(`idempotencyKey=${message.idempotencyKey}`);
		expect(log).not.toContain(message.to);
		expect(log).not.toContain(INVITE_LINK);
		expect(log).not.toContain("convidou você");
	});

	test("a failed send rethrows the transport's reason and logs it without the recipient", async () => {
		const message = inviteMessage();
		memory.failNext("unavailable");

		await expect(mail.send(message)).rejects.toMatchObject({
			reason: "unavailable",
		});

		const log = loggedLines().join("\n");
		expect(log).toContain("reason=unavailable");
		expect(log).toContain(`idempotencyKey=${message.idempotencyKey}`);
		expect(log).not.toContain(message.to);
	});

	test("a failure that is not a MailSendError logs its name, never its message", async () => {
		class BrokenTransport extends MailTransport {
			send(message: MailMessage): Promise<never> {
				return Promise.reject(new TypeError(`cannot deliver to ${message.to}`));
			}
		}
		const message = inviteMessage();

		await expect(
			new MailService(new BrokenTransport()).send(message),
		).rejects.toBeInstanceOf(TypeError);

		const log = loggedLines().join("\n");
		expect(log).toContain("reason=unknown (TypeError)");
		expect(log).not.toContain(message.to);
	});

	test.each([
		["an empty key", { idempotencyKey: "" }],
		["a key of 257 characters", { idempotencyKey: "k".repeat(257) }],
		["two recipients", { to: "maria@horizonte.com.br, joao@horizonte.com.br" }],
	])(
		"refuses %s as rejected without reaching the transport",
		async (_, change) => {
			const failure = mail.send(inviteMessage(change));

			await expect(failure).rejects.toBeInstanceOf(MailSendError);
			await expect(failure).rejects.toMatchObject({ reason: "rejected" });
			expect(memory.sent).toHaveLength(0);
		},
	);

	test("accepts a key of exactly 256 characters", async () => {
		await mail.send(inviteMessage({ idempotencyKey: "k".repeat(256) }));

		expect(memory.sent).toHaveLength(1);
	});
});
