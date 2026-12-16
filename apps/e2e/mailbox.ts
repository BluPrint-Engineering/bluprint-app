import { MAILPIT_URL } from "./env";

export interface MailboxMessage {
	subject: string;
	html: string;
	text: string;
}

interface MailpitSummary {
	ID: string;
	To: { Address: string }[];
}

interface MailpitMessage {
	Subject: string;
	HTML: string;
	Text: string;
}

const WAIT_TIMEOUT_MS = 10_000;
const POLL_INTERVAL_MS = 200;
const LINK = /https?:\/\/[^\s<>"]+/;

async function mailpit(path: string, init?: RequestInit): Promise<Response> {
	const response = await fetch(new URL(path, MAILPIT_URL), init);
	if (!response.ok) {
		throw new Error(`Mailpit answered ${response.status} to ${path}`);
	}
	return response;
}

// A quoted-printable body, which Mailpit picks for non-ASCII text, comes back with CRLF line endings.
function withLfLineEndings(body: string): string {
	return body.replace(/\r\n/g, "\n");
}

// Mailpit's to: search matches any address containing the term, so a@x.test also finds ana@x.test.
async function messageIdsFor(address: string): Promise<string[]> {
	const query = new URLSearchParams({ query: `to:"${address}"` });
	const response = await mailpit(`/api/v1/search?${query}`);
	const { messages } = (await response.json()) as {
		messages: MailpitSummary[];
	};
	const wanted = address.toLowerCase();
	return messages
		.filter(({ To }) => To.some((to) => to.Address.toLowerCase() === wanted))
		.map(({ ID }) => ID);
}

export async function waitForMessage(
	address: string,
	timeoutMs = WAIT_TIMEOUT_MS,
): Promise<MailboxMessage> {
	const deadline = Date.now() + timeoutMs;
	let [newest] = await messageIdsFor(address);
	while (!newest) {
		if (Date.now() >= deadline) {
			throw new Error(`No message reached ${address} within ${timeoutMs} ms`);
		}
		await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
		[newest] = await messageIdsFor(address);
	}
	const response = await mailpit(`/api/v1/message/${newest}`);
	const message = (await response.json()) as MailpitMessage;
	return {
		subject: message.Subject,
		html: withLfLineEndings(message.HTML),
		text: withLfLineEndings(message.Text),
	};
}

export function linkIn(message: MailboxMessage): string {
	const [link] = LINK.exec(message.text) ?? [];
	if (!link) throw new Error(`No link in the text body: ${message.text}`);
	return link;
}

export async function clearMailbox(address: string): Promise<void> {
	const ids = await messageIdsFor(address);
	// Mailpit deletes every message in the inbox when IDs is empty.
	if (ids.length === 0) return;
	await mailpit("/api/v1/messages", {
		method: "DELETE",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ IDs: ids }),
	});
}
