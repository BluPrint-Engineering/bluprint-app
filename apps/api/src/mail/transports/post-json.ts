import { MailFailureReason, MailSendError } from "../mail-message";

export const SEND_TIMEOUT_MS = 10_000;

const PLAIN_TOKEN = /^[A-Za-z0-9_-]{1,128}$/;

export interface JsonReply {
	status: number;
	body: unknown;
}

function describe(error: unknown): string {
	if (!(error instanceof Error)) return "unknown error";
	const cause = error.cause as { code?: unknown; name?: unknown } | undefined;
	const detail = plainToken(cause?.code) ?? plainToken(cause?.name);
	return detail ? `${error.name}/${detail}` : error.name;
}

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text) as unknown;
	} catch {
		return undefined;
	}
}

export function plainToken(value: unknown): string | undefined {
	return typeof value === "string" && PLAIN_TOKEN.test(value)
		? value
		: undefined;
}

export function field(body: unknown, name: string): unknown {
	return typeof body === "object" && body !== null
		? (body as Record<string, unknown>)[name]
		: undefined;
}

export async function postJson(
	service: string,
	url: string,
	headers: Record<string, string>,
	payload: unknown,
): Promise<JsonReply> {
	try {
		const response = await fetch(url, {
			method: "POST",
			headers: { "Content-Type": "application/json", ...headers },
			body: JSON.stringify(payload),
			redirect: "error",
			signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
		});
		return { status: response.status, body: parseJson(await response.text()) };
	} catch (error) {
		throw new MailSendError(
			"unavailable",
			`${service} could not be reached (${describe(error)})`,
			{ cause: error },
		);
	}
}

export function reasonForStatus(status: number): MailFailureReason {
	return status >= 400 && status < 500 && status !== 429
		? "rejected"
		: "unavailable";
}

export function isSuccess(status: number): boolean {
	return status >= 200 && status < 300;
}
