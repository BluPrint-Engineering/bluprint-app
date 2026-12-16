import { randomUUID } from "node:crypto";
import { inviteMessage } from "../../test/fixtures/mail-fixtures";
import { MailpitMailTransport } from "./transports/mailpit-mail-transport";

const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";

interface StoredMessage {
	From: { Name: string; Address: string };
	Subject: string;
	HTML: string;
	Text: string;
}

function withLfLineEndings(text: string): string {
	return text.replace(/\r\n/g, "\n");
}

async function readMailpit<T>(path: string): Promise<T> {
	const response = await fetch(new URL(path, MAILPIT_URL));
	expect(response.status).toBe(200);
	return (await response.json()) as T;
}

describe("MailpitMailTransport against the Mailpit server from docker-compose.yml", () => {
	const sentIds: string[] = [];

	afterEach(async () => {
		if (sentIds.length === 0) return;
		await fetch(new URL("/api/v1/messages", MAILPIT_URL), {
			method: "DELETE",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ IDs: sentIds.splice(0) }),
		});
	});

	test("a sent message is found by its address, with its sender, subject, HTML, text and idempotency key", async () => {
		const message = inviteMessage({
			to: `maria.souza.${randomUUID()}@construtorahorizonte.test`,
		});
		const transport = new MailpitMailTransport({
			MAILPIT_URL,
			MAIL_FROM: "BluPrint <convites@mail.bluprint.app.br>",
		});

		const { messageId } = await transport.send(message);
		sentIds.push(messageId);

		const query = new URLSearchParams({ query: `to:"${message.to}"` });
		const found = await readMailpit<{ messages: { ID: string }[] }>(
			`/api/v1/search?${query.toString()}`,
		);
		expect(found.messages.map(({ ID }) => ID)).toEqual([messageId]);

		const stored = await readMailpit<StoredMessage>(
			`/api/v1/message/${messageId}`,
		);
		expect(stored.From).toEqual({
			Name: "BluPrint",
			Address: "convites@mail.bluprint.app.br",
		});
		expect(stored.Subject).toBe(message.subject);
		expect(withLfLineEndings(stored.HTML)).toBe(message.html);
		expect(withLfLineEndings(stored.Text)).toBe(message.text);

		const headers = await readMailpit<Record<string, string[]>>(
			`/api/v1/message/${messageId}/headers`,
		);
		expect(headers["X-Idempotency-Key"]).toEqual([message.idempotencyKey]);
	});
});
