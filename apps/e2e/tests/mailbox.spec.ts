import { randomUUID } from "node:crypto";
import { type APIRequestContext, expect, test } from "@playwright/test";
import { MAILPIT_URL } from "../env";
import { clearMailbox, linkIn, waitForMessage } from "../mailbox";

const INVITE_LINK =
	"https://bluprint.app.br/convite/7f3c9a1e2b4d4c8fa0b1c2d3e4f5a6b7";

function invitation(name: string) {
	return {
		subject: `Rafael Souza convidou ${name} para a Construtora Horizonte`,
		html: `<p><strong>Rafael Souza</strong> convidou você para a Residencial Aurora.</p><p><a href="${INVITE_LINK}">Aceitar convite</a></p>`,
		text: `Rafael Souza convidou você para a Residencial Aurora.\n\nAceitar convite: ${INVITE_LINK}\n\nDúvidas: https://bluprint.app.br/ajuda`,
	};
}

async function deliver(
	request: APIRequestContext,
	to: string,
	message: ReturnType<typeof invitation>,
): Promise<void> {
	const response = await request.post(`${MAILPIT_URL}/api/v1/send`, {
		data: {
			From: { Email: "convites@mail.bluprint.app.br", Name: "BluPrint" },
			To: [{ Email: to }],
			Subject: message.subject,
			HTML: message.html,
			Text: message.text,
		},
	});
	expect(response.ok()).toBe(true);
}

async function recipientsFound(
	request: APIRequestContext,
	address: string,
): Promise<string[]> {
	const response = await request.get(`${MAILPIT_URL}/api/v1/search`, {
		params: { query: `to:"${address}"` },
	});
	const { messages } = (await response.json()) as {
		messages: { To: { Address: string }[] }[];
	};
	return messages.flatMap(({ To }) => To.map(({ Address }) => Address));
}

let ana: string;
let joana: string;

test.beforeEach(() => {
	const id = randomUUID();
	ana = `ana-${id}@horizonte.test`;
	joana = `joana-${id}@horizonte.test`;
});

test.afterEach(async () => {
	await clearMailbox(ana);
	await clearMailbox(joana);
});

test("waitForMessage returns the message to that address, not to one that contains it, and linkIn its first text link", async ({
	request,
}) => {
	await deliver(request, ana, invitation("Ana"));
	await deliver(request, joana, invitation("Joana"));

	const message = await waitForMessage(ana);

	expect(message).toEqual(invitation("Ana"));
	expect(linkIn(message)).toBe(INVITE_LINK);
});

test("waitForMessage waits for a message that arrives after it starts", async ({
	request,
}) => {
	const arriving = waitForMessage(ana);

	await deliver(request, ana, invitation("Ana"));

	expect(await arriving).toEqual(invitation("Ana"));
});

test("clearMailbox removes that address's messages and keeps those of an address that contains it", async ({
	request,
}) => {
	await deliver(request, ana, invitation("Ana"));
	await deliver(request, joana, invitation("Joana"));
	await waitForMessage(ana);

	await clearMailbox(ana);

	expect(await recipientsFound(request, ana)).toEqual([joana]);
	expect(await waitForMessage(joana)).toEqual(invitation("Joana"));
});
